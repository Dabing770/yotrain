/**
 * Reads the JSON in an AI's answer, also where it is not quite JSON: a bracket too many, missing or closed too early,
 * a second object after the first, text around them, quotation marks or LaTeX backslashes that are not escaped, an
 * answer that was cut off. JSON.parse gives up on each of these, and in a long answer one is enough.
 */

export type Obj = Record<string, unknown>

/** The keys of the object, and of the objects in its lists: they tell where a value belongs when the brackets do not. */
export type Shape = { keys: string[]; lists?: Record<string, string[]> }

/** LaTeX after a single backslash where JSON has an escape that begins the same: \frac would be a form feed and "rac". */
const TEX = String.raw`(?:[bfr][a-zA-Z]|u(?![\da-fA-F]{4})|t(?:anh?|au|ext[a-z]*|frac|heta|herefore|ilde|imes|op?|riangle)(?![a-zA-Z]))`
const TEX_HERE = new RegExp(TEX, 'y')
/** These may as well be a line break and a word, so they count only if the writer escapes no backslashes: \neq, \nu */
const TEX_N = /n(?:abla|eq?|otin|u)(?![a-zA-Z^])/y
/** Every backslash: [1] written twice before a command, as JSON wants it, [2] written once though it is LaTeX */
const BACKSLASH = new RegExp(String.raw`(\\\\(?=[a-zA-Z]))|\\\\|(\\(?=${TEX}|[^"\\/bfnrtu]))|\\.`, 'g')
const ESCAPES: Record<string, string> = { '"': '"', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' }

const START = /\{\s*(?="[a-zA-Z_]+"\s*[:：])/g
const KEY = /"([a-zA-Z_]+)"\s*[:：]/y
/** What stands after the quotation mark that ends a text in a list of texts. */
const AFTER_ITEM = /\s*(?:$|[,，]\s*(?:$|["{[\]}])|([\]}]))/y
/** … and after a text that is the value of a key. If the comma is missing, only a key that is expected counts. */
const afterValue = (known: string[]) => new RegExp(String.raw`\s*(?:$|([\]}])|\{\s*"|"(?:${known.join('|')})"\s*[:：]|[,，]\s*(?:$|[\]}]|\{\s*"|"[a-zA-Z_]+"\s*[:：]))`, 'y')
/** The seam between two texts: a text that goes on over it has swallowed the next one. */
const SEAM = /[\s[\]{}]*[,，][\s[\]{}]*"/y
const BARE = /[^\s"[\]{},，:：][^"[\]{},，\n]*/y

/** A value without quotation marks; what is no number, true, false or null stays as it is written ("5/6"). */
const bare = (s: string) => (/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s) ? Number(s) : s === 'null' ? null : s === 'true' || s === 'false' ? s === 'true' : s)

/**
 * The objects in the text, in their order. `torn`: a value in them is missing, stops in the middle, runs on into the
 * next one or belongs nowhere.
 * `intact`: it was plain JSON and nothing of it is lost; the DeepSeek API puts blanks in place of what it does not
 * recognise as JSON.
 */
export function readObjects(text: string, { keys, lists = {} }: Shape): { objects: Obj[]; torn: boolean; intact: boolean } {
  let once = 0
  let twice = 0
  for (const m of text.matchAll(BACKSLASH)) {
    if (m[1]) twice++
    else if (m[2]) once++
  }
  if (!once) {
    try {
      const end = text.lastIndexOf('}') + 1
      const o: Obj = JSON.parse(text.slice(text.indexOf('{'), end))
      // else it is wrapped in another object
      if (keys.some((k) => k in o)) return { objects: [o], torn: false, intact: !/ {3}/.test(text.slice(end)) }
    } catch {
      // not plain JSON: read what is there
    }
  }

  const unescaped = once > twice
  const inner = Object.values(lists).flat()
  /** Keys that stand in no list: one of them tells that a list has ended. */
  const outer = keys.filter((k) => !inner.includes(k))
  const AFTER_VALUE = afterValue([...keys, ...inner])
  const objects: Obj[] = []
  let torn = false
  let i = 0
  const at = (sticky: RegExp, from = i) => {
    sticky.lastIndex = from
    return sticky.exec(text)
  }

  /** The text that begins at the quotation mark. One inside it that was not escaped does not end it. */
  function readText(after: RegExp) {
    let s = ''
    for (i++; i < text.length; i++) {
      const c = text[i]
      if (c === '"') {
        const end = at(after, i + 1)
        // a "}" after it may also belong to the text: \text{"x"}
        if (end && !(end[1] === '}' && s.split('{').length > s.split('}').length)) {
          i++
          return s
        }
        if (at(SEAM, i + 1)) torn = true
      }
      if (c !== '\\') {
        s += c
        continue
      }
      const next = text[i + 1] ?? ''
      if (next === '\\') {
        i++
        // the line break of a formula, from a writer who escapes nothing
        s += unescaped && !/[a-zA-Z]/.test(text[i + 1] ?? '') ? '\\\\' : '\\'
      } else if (at(TEX_HERE, i + 1) || (unescaped && !s.endsWith('$$') && at(TEX_N, i + 1)) || !(next in ESCAPES || next === 'u')) {
        s += '\\'
      } else if (next === 'u') {
        s += String.fromCharCode(parseInt(text.slice(i + 2, i + 6), 16))
        i += 5
      } else {
        s += ESCAPES[next]
        i++
      }
    }
    torn = true
    return `${s.trimEnd()} …`
  }

  /**
   * The object whose first key stands at `i`. A value whose place is not clear is left out rather than guessed: the points
   * of one sub-question must not become those of the whole question.
   */
  function readObject() {
    const top: Obj = {}
    /** the list that is being read (without a name: an object that belongs nowhere), and the one that ended just now */
    let list: { name: string; of: unknown[] } | undefined
    let last: typeof list
    /** the last object in the list, and whether its bracket is still open */
    let item: Obj | undefined
    let open = false
    let into = top
    let key: string | undefined
    // brackets that change nothing: around the whole object, or a list inside of an object in a list
    let curly = 0
    let square = 0

    const put = (v: unknown) => {
      if (key === undefined) {
        if (list) list.of.push(v)
        else torn = true // it belongs nowhere
      } else if (!(key in into)) into[key] = v
      key = undefined
    }
    /** Another key or a bracket comes where the value should be. */
    const noValue = () => {
      if (key !== undefined) torn = true
      key = undefined
    }
    const startList = (name: string, of: unknown[] = []) => {
      list = { name, of }
      item = undefined
    }
    const endList = () => {
      last = list
      list = item = undefined
      open = false
    }
    const startItem = () => {
      item = {}
      open = true
      list!.of.push(item)
    }

    while (i < text.length) {
      const k = at(KEY)
      if (k) {
        i = KEY.lastIndex
        noValue()
        key = k[1]
        // the list ended without its bracket
        if (list && outer.includes(key)) endList()
        if (list) {
          const own = lists[list.name]
          // closed too early, the object may go on; else the next one has begun without its bracket
          if (!item || key in item || !(open || !own || own.includes(key))) startItem()
          into = item!
        } else {
          last = undefined
          into = top
        }
        continue
      }
      const c = text[i]
      if (c === '"') {
        put(readText(key === undefined && list ? AFTER_ITEM : AFTER_VALUE))
        continue
      }
      const word = at(BARE)
      if (word) {
        i = BARE.lastIndex
        // a number at the very end may have had more digits
        if (i < text.length) put(bare(word[0].trim()))
        continue
      }
      i++
      if (c === '[') {
        if (key !== undefined && !list) {
          startList(key)
          put(list!.of)
        } else square++
      } else if (c === ']') {
        noValue()
        if (square) square--
        // the bracket of the object is missing, or this one is too many: the next key tells
        else if (open) open = false
        else endList()
      } else if (c === '{') {
        if (key !== undefined && !list && !keys.includes(key) && !Object.keys(top).length) {
          // the whole object is wrapped in another one
          curly++
          key = undefined
          continue
        }
        if (!list) {
          // one object where a list of them belongs, or one more after the list, or one that belongs nowhere
          if (key !== undefined && lists[key]) {
            startList(key)
            put(list!.of)
          } else if (key === undefined && last) startList(last.name, last.of)
          else startList('')
        }
        key = undefined
        startItem()
      } else if (c === '}') {
        noValue()
        if (open) {
          open = false
          if (!list!.name) endList()
        } else if (curly) curly--
        else if (!(list && at(/\s*(?:[,，]\s*\{|\])/y))) {
          // the end, unless it came too early: then a key follows that is still missing (and this is no object from a list)
          const more = at(/[\s,，}\]]*"([a-zA-Z_]+)"\s*[:：]/y)
          if (!more || !keys.includes(more[1]) || more[1] in top || Object.keys(top).some((x) => !keys.includes(x))) return top
          endList()
        }
      }
    }
    noValue()
    return top
  }

  for (;;) {
    START.lastIndex = i
    if (!START.exec(text)) break
    i = START.lastIndex
    objects.push(readObject())
  }
  return { objects, torn, intact: false }
}

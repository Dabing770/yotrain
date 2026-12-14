// mathjax-full evaluates `require` to read its version unless this global
// exists; it must be set before any mathjax module is evaluated.
;(globalThis as unknown as { PACKAGE_VERSION: string }).PACKAGE_VERSION = '3.2.1'
export {}

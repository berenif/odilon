// Use the very files served by Pages, regardless of the caller's working directory.
const assets=new URL('../../docs/le-quartier/assets/',import.meta.url)
export const asset=name=>new URL(name,assets)

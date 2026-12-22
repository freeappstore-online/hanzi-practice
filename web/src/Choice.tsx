/** One row of pill-shaped radio buttons. */
export function Choice<T extends string>({legend,value,options,onChange}:{legend:string;value:T;options:{value:T;label:string}[];onChange:(value:T)=>void}) {
  return <fieldset className="flex min-w-0 flex-wrap items-center gap-2">
    <legend className="mb-1 w-full break-words text-sm font-semibold">{legend}</legend>
    {options.map(o=><label key={o.value} className={`inline-flex min-h-10 max-w-full cursor-pointer items-center rounded-full border px-3 py-1 text-left text-sm break-words has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${o.value===value?'border-accent bg-accent-soft font-bold text-accent-deep':'border-line-strong bg-panel'}`}>
      <input type="radio" className="sr-only" name={legend} value={o.value} checked={o.value===value} onChange={()=>onChange(o.value)}/>{o.label}
    </label>)}
  </fieldset>
}

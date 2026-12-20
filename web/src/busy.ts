/** True while a Practice card is in progress, so an app update waits (#19). */
let busy=false
export const setPracticeBusy=(value:boolean)=>{busy=value}
export const practiceBusy=()=>busy

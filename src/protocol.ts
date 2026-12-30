export type Server = { name:string; model:string; group:string }
export type Chip = { id:string; health:string; util:number|null; used:number|null; total:number|null; processes:number }
export type Sample = { chips:Chip[]; error?:string; at:number }
declare module 'orca' {
 interface PluginRequests {
  'inventory': {output:Server[]}
  'regroup': {input:{names:string[]; group:string}; output:Server[]}
  'sample': {input:{name:string}; output:Sample}
 }
}

import { getSupabase } from './supabase'
export async function prepareCueAction(payload:Record<string,unknown>){
  const {data,error}=await getSupabase().functions.invoke('cuevoice',{body:{action:'prepare',payload}})
  if(error||!data?.id)throw Error('Could not prepare confirmation.')
  return data.id as string
}
export async function executeCueAction(id:string){
  const {data,error}=await getSupabase().functions.invoke('cuevoice',{body:{action:'execute',id}})
  if(error||data?.saved!==true)throw Error('Could not confirm the change.')
  return data
}

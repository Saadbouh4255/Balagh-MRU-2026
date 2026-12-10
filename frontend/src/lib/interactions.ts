import { db } from './supabase'

/** The unique(report_id,user_id) database constraint is the final duplicate-vote guard. */
export async function toggleVote(reportId:string,userId:string,currentVoteId?:string|null) {
  const result=currentVoteId
    ? await db().from('votes').delete().eq('id',currentVoteId).eq('user_id',userId)
    : await db().from('votes').insert({report_id:reportId,user_id:userId})
  if(result.error)throw result.error
}

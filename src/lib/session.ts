import { isDeepStrictEqual } from "node:util";
import { Day } from "./day";
import { Preview, preview } from "./solve";
import { validate } from "./rules";
export function apply(day: Day, proposal: Preview, approveMoves: boolean) {
  if (proposal.base !== day.revision) throw Error("Stale proposal");
  const checked = preview(day, proposal.add, proposal.mode, proposal.choices);
  if (
    !isDeepStrictEqual(checked, proposal) ||
    (!approveMoves && checked.moves.length) ||
    validate(checked.next).length
  )
    throw Error("Invalid proposal");
  return checked.next;
}

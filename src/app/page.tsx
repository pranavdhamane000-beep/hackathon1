import {lectures,period} from '../lib/day'
export default function Home(){return <main>{lectures.map(l=><p key={l.id}>{period(l.original.start)} {l.group} {l.subject} {l.original.teacher} {l.original.room}</p>)}</main>}

import {DatabaseSync} from "node:sqlite";
// Isolated in-memory SQLite adapter; never connects to Cloudflare.
export function fixtureDB(){
 const sql=new DatabaseSync(":memory:");
 return {prepare(q){let values=[];const p={bind(...v){values=v;return p;},async run(){const x=sql.prepare(q).run(...values);return {meta:{changes:Number(x.changes)}};},async first(){return sql.prepare(q).get(...values);}};return p;},async batch(items){const result=[];for(const x of items)result.push(await x.run());return result;},close(){sql.close();}};
}

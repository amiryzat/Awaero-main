// Bundles the app's real src/lib/useSystem.ts with the phone-only modules replaced by fakes,
// so the connection logic can run in plain Node. Writes <tmp>/usys.bundle.mjs.
import { build } from "../../../web-dashboard/node_modules/esbuild/lib/main.js";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
const mocks = {
  "expo-secure-store": `export const getItemAsync=async()=>globalThis.__session===undefined?JSON.stringify({token:"test",server_id:"mac"}):globalThis.__session, setItemAsync=async(k,v)=>{globalThis.__session=v}, deleteItemAsync=async()=>{globalThis.__session=null};`,
  "@react-native-async-storage/async-storage": `const m=globalThis.__mem; export default { getItem:async k=>m.has(k)?m.get(k):null, setItem:async(k,v)=>{m.set(k,v)}, removeItem:async k=>m.delete(k) };`,
  react: `export const useSyncExternalStore=(sub,get)=>{ sub(()=>{}); return get(); };`,
  "react-native": `export const AppState={currentState:"active",addEventListener(){}};`,
  "expo-network": `export const NetworkStateType={WIFI:"WIFI",CELLULAR:"CELLULAR"}; export const getIpAddressAsync=async()=>globalThis.__ip||"192.168.0.58"; export const getNetworkStateAsync=async()=>globalThis.__net||{isConnected:true,type:"WIFI"};`,
};
const r = await build({ entryPoints: [new URL("../../src/lib/useSystem.ts", import.meta.url).pathname], bundle: true, write: false, format: "esm", platform: "node",
  plugins: [{ name: "mock", setup(b) { b.onResolve({ filter: /.*/ }, (a) => mocks[a.path] ? { path: a.path, namespace: "mock" } : (a.path.startsWith("@/") ? { path: a.path, namespace: "stub" } : null)); b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: mocks[a.path], loader: "js" })); b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export {}", loader: "js" })); } }] });
writeFileSync(tmpdir() + "/usys.bundle.mjs", r.outputFiles[0].text);

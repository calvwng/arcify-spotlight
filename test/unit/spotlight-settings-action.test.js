import { it, expect, vi, afterEach } from 'vitest';
import { SpotlightSettingsActionController, SETTINGS_RESULT_TYPE } from '../../shared/spotlight-settings-action.js';
import { SharedSpotlightLogic } from '../../shared/shared-component-logic.js';
import { SpotlightUtils } from '../../shared/ui-utilities.js';
const gesture = { type:'click', button:0, isTrusted:true };
const fixture=()=>{const send=vi.fn(async()=>({success:true})),showError=vi.fn(),showSuccess=vi.fn();const c=new SpotlightSettingsActionController({api:{runtime:{sendMessage:send}},showError,showSuccess});return {c,send,showError,showSuccess,r:c.results('Spotlight settings')[0]};};
afterEach(()=>vi.useRealTimers());
it.each(['Spotlight settings','spotlight options','connection settings','pairing','open spotlight preferences','settngs'])('one local match for %s without pairing reads',query=>{const {c}=fixture();expect(c.results(query)).toHaveLength(1);expect(c.results(query)[0].type).toBe(SETTINGS_RESULT_TYPE);});
it.each(['','Arcify settings','chrome://settings','settings documentation','https://settings.test/'])('does not misroute %s',query=>expect(fixture().c.results(query)).toEqual([]));
it('renders and ranks one distinct local action without replacing web search or Arcify settings',()=>{const {r}=fixture(),search={type:'search-query',title:'settings',metadata:{query:'settings'}},arc={type:'arcify-space-action',metadata:{spaceAction:{command:'openSettings'},matchScore:1}};const results=SharedSpotlightLogic.combineResults(search,[],{query:'settings',actions:[r,arc]});expect(results).toHaveLength(3);expect(results.filter(v=>v.type===SETTINGS_RESULT_TYPE)).toEqual([r]);expect(results.at(-1)).toBe(search);expect(SpotlightUtils.formatResult(r).title).toBe('Spotlight settings');expect(SpotlightUtils.getFaviconUrl(r)).toMatch(/^data:image\/svg/);});
it.each([{isTrusted:false},{repeat:true},{isComposing:true},{ctrlKey:true},{type:'keydown',key:'ArrowDown'}])('rejects non-explicit gesture %j',extra=>{const {c,r,send}=fixture();expect(c.invoke(r,{...gesture,...extra})).toBe(true);expect(send).not.toHaveBeenCalled();});
it('claims one pending dispatch across button and search clicks and uses the existing local route',async()=>{const {c,r,send,showSuccess}=fixture();let finish;send.mockImplementation(()=>new Promise(resolve=>finish=resolve));c.invoke(r,gesture);c.invoke(r,{type:'keydown',key:'Enter',isTrusted:true});expect(send).toHaveBeenCalledExactlyOnceWith({action:'arcifyBridgeOpenSettings'});finish({success:true});await c.operation;expect(showSuccess).toHaveBeenCalledOnce();expect(c.pending).toBe(false);expect(c.invoke({type:'history'},gesture)).toBe(false);});
it('reports rejection without generic navigation or replay',async()=>{const {c,r,send,showError}=fixture();send.mockResolvedValue({success:false});c.invoke(r,gesture);await c.operation;expect(showError).toHaveBeenCalledWith(expect.stringContaining('Spotlight settings'));expect(send).toHaveBeenCalledTimes(1);});
it('times out without replay and ignores a late success',async()=>{vi.useFakeTimers();const {c,r,send,showError,showSuccess}=fixture();let finish;send.mockImplementation(()=>new Promise(resolve=>finish=resolve));c.invoke(r,gesture);await vi.advanceTimersByTimeAsync(5001);await c.operation;expect(showError).toHaveBeenCalledWith(expect.stringContaining('not confirmed'));finish({success:true});await Promise.resolve();expect(showSuccess).not.toHaveBeenCalled();expect(send).toHaveBeenCalledTimes(1);});
it('disposed surfaces cannot dispatch or report a late result',async()=>{const {c,r,send,showSuccess}=fixture();let finish;send.mockImplementation(()=>new Promise(resolve=>finish=resolve));c.invoke(r,gesture);c.dispose();finish({success:true});await c.operation;c.invoke(r,gesture);expect(send).toHaveBeenCalledTimes(1);expect(showSuccess).not.toHaveBeenCalled();expect(c.results('settings')).toEqual([]);});

it.each(['Spotlight commands','open Spotlight command reference','show spotlight shortcuts','spotlight help'])('offers a distinct exact reference query %s',async query=>{
 const {c,send,showSuccess}=fixture(); const refs=c.results(query);expect(refs).toHaveLength(1);
 const result=refs[0];expect(SpotlightUtils.formatResult(result).title).toBe('Spotlight commands');
 const search={type:'search-query',title:query,metadata:{query}};
 expect(SharedSpotlightLogic.combineResults(search,[],{query,actions:refs})).toEqual([result,search]);
 c.invoke(result,{type:'keydown',key:'Enter',isTrusted:true}); await c.operation;
 expect(send).toHaveBeenCalledExactlyOnceWith({action:'spotlightOpenCommandReference'});expect(showSuccess).toHaveBeenCalledWith(expect.stringContaining('Spotlight commands'));
});
it.each(['commands','keyboard shortcuts','spotlight commands documentation','Spotlight commands?','https://example.com/spotlight-help'])('does not reserve unrelated reference query %s',query=>expect(fixture().c.results(query)).toEqual([]));
it('keeps reference and settings on one pending gesture guard',async()=>{
 const {c,send,r}=fixture();let finish;send.mockImplementation(()=>new Promise(resolve=>finish=resolve));
 const reference=c.results('Spotlight commands')[0];c.invoke(reference,gesture);c.invoke(r,gesture);
 expect(send).toHaveBeenCalledExactlyOnceWith({action:'spotlightOpenCommandReference'});finish({success:true});await c.operation;
});

// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { commandReferenceGroups, SHORTCUT_NAMES } from '../../shared/command-reference-data.js';
import { namedBrowserPageReferenceEntries, namedBrowserPageResult } from '../../shared/named-browser-pages.js';
import { focusSpaceName, namedFocusReferenceEntry } from '../../shared/space-focus-query.js';
import { ACTION_DEFINITIONS, matchActionQuery } from '../../shared/arcify-space-actions-ui.js';
import { TAB_ACTION_DEFINITIONS, tabActionDefinition } from '../../shared/arcify-tab-actions-ui.js';
import { SPLIT_ACTION_DEFINITIONS } from '../../shared/arcify-split-actions-ui.js';
import { renderAssignedShortcuts, renderCommandReference } from '../../command-reference.js';
import { openCommandReference } from '../../shared/command-reference-navigation.js';

describe('command reference renderer',()=>{
 beforeEach(()=>{
   const doc=new DOMParser().parseFromString(readFileSync('command-reference.html','utf8'),'text/html');
   document.body.replaceChildren(...doc.body.childNodes);
 });
 it('uses current shared action labels and valid matching phrases without claiming future commands',()=>{
   const rows=commandReferenceGroups().flatMap(group=>group.commands);
   for(const definition of [...Object.values(ACTION_DEFINITIONS),...Object.values(TAB_ACTION_DEFINITIONS),...Object.values(SPLIT_ACTION_DEFINITIONS),tabActionDefinition('renameCurrentTab',{tab:{section:'saved'}}),tabActionDefinition('setCurrentTabMuted',{tab:{muted:true}})]){
      expect(rows.find(row=>row.title===definition.title)?.query).toBe(definition.title);
      expect(matchActionQuery(definition.title,definition.terms)).not.toBeNull();
   }
   renderCommandReference(document);
   expect(document.getElementById('command-reference-list').textContent).toContain('Spotlight commands');
   const nativePages = namedBrowserPageReferenceEntries();
   expect(nativePages).toHaveLength(4);
   for (const entry of nativePages) {
       const result = namedBrowserPageResult(entry.query);
       expect(result.title).toBe(entry.title);
       expect(entry.note).toContain(result.url);
       expect(rows).toContainEqual(entry);
       expect(document.getElementById('command-reference-list').textContent).toContain(entry.title);
   }
   const focusExample = namedFocusReferenceEntry();
   expect(rows).toContainEqual(focusExample);
   expect(focusSpaceName(focusExample.query.replace('[Space name]', 'Personal'))).toBe('Personal');
   expect(document.getElementById('command-reference-list').textContent).toContain(focusExample.query);
   expect(document.getElementById('command-reference-list').querySelectorAll('dt')).toHaveLength(rows.length);
   expect(document.querySelectorAll('[href="options.html"]')).toHaveLength(1);
   const settingsDoc=new DOMParser().parseFromString(readFileSync('options.html','utf8'),'text/html');
   const link=settingsDoc.querySelector('[href="command-reference.html"]');
   expect(link.target).toBe('_blank');expect(link.relList.contains('noopener')).toBe(true);
 });
 it('reports the actual assigned and explicitly unassigned extension shortcuts, not defaults',async()=>{
   await renderAssignedShortcuts(document,{commands:{getAll:vi.fn(async()=>[{name:'toggleSpotlight',shortcut:'Ctrl+Shift+7'},{name:'toggleSpotlightNewTab',shortcut:''},{name:'other',shortcut:'Ctrl+U'}])}});
   expect([...document.querySelectorAll('#assigned-shortcuts dd')].map(node=>node.textContent)).toEqual(['Ctrl+Shift+7','Not assigned']);
   expect(Object.keys(SHORTCUT_NAMES)).toEqual(Object.keys(JSON.parse(readFileSync('manifest.json','utf8')).commands));
 });
 it.each([undefined,[],[{name:'toggleSpotlight',shortcut:'Alt+L'},{name:'toggleSpotlight',shortcut:'Alt+T'}]])('does not fabricate missing or ambiguous assignment information',async result=>{
   await renderAssignedShortcuts(document,{commands:{getAll:async()=>result}});
   expect([...document.querySelectorAll('#assigned-shortcuts dd')].map(node=>node.textContent)).toEqual(['Unavailable','Unavailable']);
 });
 it.each([undefined,null,1,'   '])('does not claim an unavailable/malformed shortcut %s is unassigned',async shortcut=>{
   await renderAssignedShortcuts(document,{commands:{getAll:async()=>[{name:'toggleSpotlight',shortcut},{name:'toggleSpotlightNewTab',shortcut:''}]}});
   expect([...document.querySelectorAll('#assigned-shortcuts dd')].map(n=>n.textContent)).toEqual(['Unavailable','Not assigned']);
 });
 it('displays shortcut strings literally as text',async()=>{
   await renderAssignedShortcuts(document,{commands:{getAll:async()=>[{name:'toggleSpotlight',shortcut:'<b>x</b>'}]}});
   expect(document.querySelector('#assigned-shortcuts dd').textContent).toBe('<b>x</b>');
   expect(document.querySelector('#assigned-shortcuts b')).toBeNull();
 });
});

describe('local reference navigation',()=>{
 function setup(){
   const tab={id:23,windowId:5,active:true,url:'https://example.com/'};
   const api={runtime:{id:'owner',getURL:vi.fn(path=>'chrome-extension://owner/'+path)},tabs:{get:vi.fn(async()=>tab),create:vi.fn(async()=>({id:24,windowId:5}))}};
   return {tab,api,sender:{id:'owner',tab:{...tab}}};
 }
 it('opens only its bundled reference in the exact requesting window without replacing the source',async()=>{
   const {api,sender}=setup();await openCommandReference(api,sender);
   expect(api.tabs.create).toHaveBeenCalledExactlyOnceWith({windowId:5,url:'chrome-extension://owner/command-reference.html',active:true});
 });
 it.each([{id:'other'},{tab:null},{tab:{id:23,windowId:null}}])('rejects a missing or foreign source %#',async changes=>{
   const {api,sender}=setup();await expect(openCommandReference(api,{...sender,...changes})).rejects.toThrow();
   expect(api.tabs.create).not.toHaveBeenCalled();
 });
 it.each([{active:false},{windowId:6},{url:'https://other.test/'},{pendingUrl:'https://other.test/'}])('rejects changed sources %#',async changes=>{
   const {api,sender,tab}=setup();Object.assign(tab,changes);
   await expect(openCommandReference(api,sender)).rejects.toThrow();expect(api.tabs.create).not.toHaveBeenCalled();
 });
 it('never retries an uncertain destination response',async()=>{
   const {api,sender}=setup();api.tabs.create.mockResolvedValue(null);
   await expect(openCommandReference(api,sender)).rejects.toThrow();expect(api.tabs.create).toHaveBeenCalledTimes(1);
 });
});

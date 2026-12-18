import {test} from 'node:test'
import assert from 'node:assert/strict'
import {confirmationDetails} from '../src/finalUIPolish.mjs'
test('logout has explicit destructive action',()=>{const d=confirmationDetails('Are you sure you want to log out? Export your work.');assert.equal(d.accept,'Log out');assert.equal(d.danger,true);assert.match(d.message,/Export/)})
test('demo confirmation is distinct from logout',()=>{assert.equal(confirmationDetails('Exit demo? Export your work.').accept,'Exit demo')})
test('all other destructive actions retain clear action labels',()=>{for(const [text,action] of [['Clear this project?','Clear project'],['Return to Workspace?','Return to workspace'],['Start a new analysis?','Start analysis'],['Replace your edits with the generated brief?','Restore brief']]){const d=confirmationDetails(text);assert.equal(d.accept,action);assert.equal(d.danger,true)}})
test('non-destructive confirmations and fallback',()=>{assert.equal(confirmationDetails('Switch questions?').accept,'Switch question');assert.equal(confirmationDetails('Replace your current request').accept,'Load example');assert.equal(confirmationDetails('Other').accept,'Continue');assert.equal(confirmationDetails('Other').danger,false)})

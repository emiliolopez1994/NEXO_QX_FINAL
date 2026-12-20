import test from 'node:test';
import assert from 'node:assert/strict';
import {bestOption, compareCenters} from '../shared/comparison';
import {centers,defaults} from '../shared/catalog';
import {passwordError,passwordHint} from '../shared/password';

test('Contraseña con Unicode, longitud y símbolos',()=>{
  assert.equal(passwordError('Ábcdefghijk!'),'');
  for(const value of ['Aa!','abcdefghi123!','ABCDEFGHI123!','Abcdefghij12','Abcdefghijk ',null])assert.equal(passwordError(value),passwordHint);
  assert.ok(passwordError('Aa!'+'x'.repeat(254)));
});
test('La comparación elige una sala disponible, respeta la preparación y la clínica asignada',()=>{
  const day='2099-02-09';
  const config={...defaults,rates:{...defaults.rates,hemovida:100}};
  const slot={center:'hemovida',date:day,start:480,room:1,minutes:120};
  const options=compareCenters(centers,[slot],config,day,120,0);
  assert.equal(bestOption(options).total,200);
  assert.equal(bestOption(options).first.room,2);
  assert.equal(bestOption(options,'rio').center.id,'rio');
  const full=compareCenters(centers,[slot,{...slot,room:2}],config,day,120,0);
  assert.equal(bestOption(full).first.start,630);
  assert.equal(bestOption(compareCenters(centers,[],config,'2000-01-01',120)),undefined);
})

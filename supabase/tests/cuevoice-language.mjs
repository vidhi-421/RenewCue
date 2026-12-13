import assert from 'node:assert/strict'
import {createServer} from 'vite'
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}})
try{
 const {normalizeCueCommand}=await vite.ssrLoadModule('/src/lib/cueNormalize.ts')
 const {localizeCue}=await vite.ssrLoadModule('/src/lib/cueLanguage.ts')
 assert.equal(normalizeCueCommand('जीमेल स्कैन करो।'),'scan my gmail')
 assert.equal(normalizeCueCommand('gmail scan karo'),'scan my gmail')
 assert.equal(normalizeCueCommand('हाँ'),'confirm')
 assert.equal(normalizeCueCommand('set price to ७९९'),'set price to 799')
 assert.equal(localizeCue('Change saved.','hi-IN'),'बदलाव सहेज लिया गया है।')
 console.log('PASS Hindi and Hinglish commands, confirmation, numerals and localized result')
}finally{await vite.close()}

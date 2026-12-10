const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const read=p=>require('node:fs').readFileSync(path.join(__dirname,'..',p),'utf8');

test('Privacy Policy is accessible before Google authorization and from Settings',()=>{
 const html=read('index.html');
 assert.match(html, /id="webAuthGate"[\s\S]*?granting Drive access[\s\S]*?href="\.\/privacy\.html"[\s\S]*?id="webGoogleSignIn"/);
 assert.match(html, /id="privacyDetail"[\s\S]*?href="\.\/privacy\.html"/);
 assert.match(read('service-worker.js'), /'\.\/privacy\.html'/);
});
test('Android excludes both ordinary and device-protected app data from OS copies',()=>{
 const manifest=read('android/app/src/main/AndroidManifest.xml');
 assert.match(manifest, /android:allowBackup="false"/);
 assert.match(manifest, /android:fullBackupContent="false"/);
 assert.match(manifest, /android:dataExtractionRules="@xml\/myday_data_extraction"/);
 const rules=read('android/app/src/main/res/xml/myday_data_extraction.xml');
 for(const mode of ['cloud-backup','device-transfer']){
  const part=rules.split('<'+mode+'>')[1].split('</'+mode+'>')[0];
  for(const domain of ['root','file','database','sharedpref','external','device_root','device_file','device_database','device_sharedpref'])
   assert.ok(part.includes('<exclude domain="'+domain+'" path="." />'),mode+': '+domain);
 }
});

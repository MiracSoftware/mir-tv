// SideStore/AltStore kaynağını derlenen uygulamanın bilgilerinden üretir.
// Kullanım: node scripts/altstore.js <Info.plist'in JSON hali> <ipa> <etiket>
const fs = require('fs');
const path = require('path');

const [infoFile, ipa, tag] = process.argv.slice(2);
const info = JSON.parse(fs.readFileSync(infoFile, 'utf8'));
const repo = 'https://github.com/MiracSoftware/mir-tv';

// AltStore, uygulamanın istediği her iznin kaynakta yazmasını şart koşar.
const privacy = Object.fromEntries(
  Object.entries(info).filter(([name]) => name.endsWith('UsageDescription')),
);

console.log(
  JSON.stringify(
    {
      name: 'Mir TV',
      apps: [
        {
          name: 'Mir TV',
          bundleIdentifier: info.CFBundleIdentifier,
          developerName: 'Miraç Koca (MiracOS)',
          localizedDescription: 'Yasal olarak ücretsiz filmler, film kataloğu ve kendi videoların.',
          iconURL: 'https://raw.githubusercontent.com/MiracSoftware/mir-tv/main/app/assets/icon.png',
          appPermissions: { entitlements: [], privacy },
          versions: [
            {
              version: info.CFBundleShortVersionString,
              buildVersion: info.CFBundleVersion,
              date: new Date().toISOString(),
              downloadURL: `${repo}/releases/download/${tag}/${path.basename(ipa)}`,
              size: fs.statSync(ipa).size,
              minOSVersion: info.MinimumOSVersion,
            },
          ],
        },
      ],
      news: [],
    },
    null,
    2,
  ),
);

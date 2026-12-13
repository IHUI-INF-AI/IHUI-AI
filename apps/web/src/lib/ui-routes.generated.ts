// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * UI 路由清单（自动生成，请勿手改）。
 *
 * 由 apps/web/scripts/generate-ui-routes.mjs 扫描 app 下的 page.tsx 生成；
 * 运行： node apps/web/scripts/generate-ui-routes.mjs
 * 供 src/lib/ui-action-registry.ts 校验 navigate 动作的跳转目标。
 */
// IHUI-GEN-PIN-BEGIN
// generator: apps/web/scripts/generate-ui-routes.mjs
// sourceCommit: 593f819bac033996b2fc896d72c045a18fddb6be
// inputsSha256: f5a54460e1b62982fbefdd92d63089d8145a839c40aac56e556573f9044d4cae
// input: apps/web/app/(auth)/apple/callback/page.tsx 89fcde351942f1e6cd19e976c3fec39222e80a77396a1d413d16f450d9f95cd8
// input: apps/web/app/(auth)/callback/page.tsx 5c520fe4b95ed2f55bc6ec9b171f5cdd1deab6834238931021082337e3fc26dd
// input: apps/web/app/(auth)/forgot-password/page.tsx ebf3e4b50c09d9871131b9fbdc5cddb79c0f9c73bc5775c5ce56dd08a0fa2443
// input: apps/web/app/(auth)/google/callback/page.tsx 778afef2ebe7dc574ecbccd2167821beeceafc85382cc082b3f6786d2c6b75be
// input: apps/web/app/(float)/company-float/page.tsx 1515b9021bc311a061e16918b71166f58fb35c5a26f96ee554f4c64e5f095adc
// input: apps/web/app/(float)/master-float/page.tsx 9c68b8a98724c039ac7934a35ee8abd3914f9a9b0566aee94a7990b1f099c004
// input: apps/web/app/(main)/a2a/page.tsx 6a4481c8a10958a33d387e17dcbc4c69089c28969fd150ced9c3ca7333cb1730
// input: apps/web/app/(main)/about/page.tsx e4da87e33fd75de0c793af97c5b89a73f0ccae6d409ad55be622611b367317be
// input: apps/web/app/(main)/account-pool/page.tsx 80bda40b8f63d046688e894157f193e345ae1a6d64e98ffc6579b78ce590037f
// input: apps/web/app/(main)/activities/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/activities/page.tsx d4a041164dab9cd06efab7b713c8c4d1275e28137a25fcb5427e4a5be387d6cd
// input: apps/web/app/(main)/admin/about-us/page.tsx e54707a1581a51e13b68bd0fec6cc50acaf906ebf67dd63b42df85986bb644e4
// input: apps/web/app/(main)/admin/advertise/page.tsx 9441858655e56f815c979141a0c7580cb3e156bb5e4144cac58850d732cb3004
// input: apps/web/app/(main)/admin/agent-rules/page.tsx d30aeeab61a6bd8353063225cbceb0b18818b54ea9d037471b51d1b01144ded0
// input: apps/web/app/(main)/admin/agent-task/page.tsx 98e25f269756171f0841d5f1f44aad85790b7def3f8993cd8cd229cda1f211ef
// input: apps/web/app/(main)/admin/agents/categories/page.tsx dda76668817127bffb76ccbb13061cc60f9e11ef3cff051bd0a8ce9fcce619f1
// input: apps/web/app/(main)/admin/agents/examine/page.tsx 95e4d1b6ecc19f6abece76f732356cb77ba0441f8a2ab89f634cb68240e1be5c
// input: apps/web/app/(main)/admin/agents/page.tsx f07d2dd61cae9d9c5ac04405e3f08ed7d3cd7fdfb67762bb73b2d214ba9c2503
// input: apps/web/app/(main)/admin/agents/settlement/page.tsx ce3d828dafd2c3e4e7e8e03827d4374dfb69a1aa918e7d15cbd57942af161ffd
// input: apps/web/app/(main)/admin/agreements/page.tsx 6f2b33fa7f02d6378fa085ca6fc9c5745184b1caa184c0a5b404fdb5c2e01696
// input: apps/web/app/(main)/admin/ai-cost/page.tsx 93394d398176a38679531fc1e6868c79a649cf9f6c38f255e04b5b8984eaa97f
// input: apps/web/app/(main)/admin/ai-feed/page.tsx 3ed2fa5736965a05997a4e7a035cdd2d145992daf76f5a7e4ad05aa93ba48a2a
// input: apps/web/app/(main)/admin/ai-gc/page.tsx 92cd67dc8362ca90a5024337626a525a50aaacb580513b3e3493e4d38e9cf60d
// input: apps/web/app/(main)/admin/ai-metrics/page.tsx e805dbf71df1f457cc4180afe87d8a9f3da6a0ce3e8d45d47e86a8e623c73c3d
// input: apps/web/app/(main)/admin/ai-models/page.tsx 6e0c3f7de875797eebe7f1023251f454a4fd9d806e16d4c9119910e1354989f1
// input: apps/web/app/(main)/admin/ai-pricing/page.tsx 37185af86d01c5741c93e87d7d33d0c3c6403cfc68f96a7a96e028d0a826a673
// input: apps/web/app/(main)/admin/ai-skills/page.tsx f7ecefd78d6ced58516553afe7995db1a76223756e45934c7162dae96ce8a79c
// input: apps/web/app/(main)/admin/ai-world/sites/page.tsx 7dd4e0df9ac9c5cc7275be611c2459918b7bf9b54241ded8c53f39b0c9e39a7f
// input: apps/web/app/(main)/admin/announcements/page.tsx 32dab6ec13d951b763e3b41fddfb10b1c37ba32e3fe498482c3cd61b1448470f
// input: apps/web/app/(main)/admin/api-debug/page.tsx 069a6a40b06ac620f2fd60807dfa6a20cde671701a2cb8020401875dbb53a0ef
// input: apps/web/app/(main)/admin/api-groups/page.tsx d99f744261fc58dc26621cb213d3c8b71e07b1e1f46b1006d33d9617fa4e2721
// input: apps/web/app/(main)/admin/api-logs/page.tsx 5d1401a8c5a35233f396965956c8f4f7227ea67dfd1d331107ed2a83dbc255af
// input: apps/web/app/(main)/admin/api-platform/apps/page.tsx 9f73c43dedc59b957081224eb2487176e9cf91f7bd7e1dd1348a504744895f6b
// input: apps/web/app/(main)/admin/api-platform/billing/page.tsx 7b7a70832cc3ea7ad0fbb1b6be998b8bc97b89c18cc9f445e85879cd13219090
// input: apps/web/app/(main)/admin/api-platform/packages/page.tsx 8c0ba568d76ff7b2d36cba4bfd0e45af778d4d2f33e5011b745e72f711bda541
// input: apps/web/app/(main)/admin/api-platform/usage/page.tsx 96376f52a0d35c7a1a81df42bd155f2c85245ff146802b36a5fa782b4514443f
// input: apps/web/app/(main)/admin/api-usage/page.tsx a3f12fa97e8d5c92579c7df4b8464d77503b46a0a0952f4ea09882a5311b832e
// input: apps/web/app/(main)/admin/articles/page.tsx 5f7ea8ae2c982995db88fd8d52ea4c04ab3d1e2b4bfbf522ba4d4fe1efb89e7a
// input: apps/web/app/(main)/admin/asks/page.tsx 808b7c0ef1c34f7a2067fd5d1e91622617e3136ef2c9e22c05a92e4134a5a600
// input: apps/web/app/(main)/admin/auth-accounts/page.tsx 5dd41ab6cf4ca4350b5bfaa222251e37cbf21b692770af3ee6c16cb4fbba7ea5
// input: apps/web/app/(main)/admin/auth-dept/page.tsx c9048ded53514cec2b0424c48f9cef77ef7ada1c768d7de643879d0008ae45ef
// input: apps/web/app/(main)/admin/auth-find-info/page.tsx e3922f8fed06c2b34bf455ced406b0cc3f90b2540911dca74ca6aba08908396c
// input: apps/web/app/(main)/admin/auth-role/page.tsx 55a0226fc98316355db9fc2b482aa8d70a1649527c3dc71fa2d629159bb84013
// input: apps/web/app/(main)/admin/auth-user-vip/page.tsx 91ba9859b6bc824d945ab217b01eb43a5453995e0c305ea65978d743dd7f5c1f
// input: apps/web/app/(main)/admin/auth-veri-codes/page.tsx feeb89ee9fe7d02d05946c3c8911d4dbb0d7f514e06f04a12ac1637fa096a77a
// input: apps/web/app/(main)/admin/backend-health/page.tsx cc76239b400bc9eff69fb0932020106745e42dc94c4141001699ea52ae2f8d2a
// input: apps/web/app/(main)/admin/backup-jobs/page.tsx 1a1347af7679cab6e6f81ac9b4ac0ed3c845fcf4ba03b597511c19e11204474c
// input: apps/web/app/(main)/admin/behavior-analytics/page.tsx 85d1fc2d328311265653dcd63ec74d38be1b91e570525b3510471a2a34eeef66
// input: apps/web/app/(main)/admin/behavior/page.tsx 7badd918fd7fa1cc49f18b2ce2d1d97496c3c7f5e8ef01160f3b3c5f6100ea71
// input: apps/web/app/(main)/admin/bi-dashboard/page.tsx 3151ac8b97a7bb0f22c45a2c3af646133f39c54cb2eaf118aca5a41fe517cbe6
// input: apps/web/app/(main)/admin/carousel/page.tsx 6bd992ff8533550a2ea76306b06b68441949bde164b87b74e254a6b71546c9a0
// input: apps/web/app/(main)/admin/certificate/page.tsx 6dc14c334c1d6591cc7efb3f210ad7585d7c096640fec841c5e8cde5d7b3fa48
// input: apps/web/app/(main)/admin/certificate/templates/page.tsx 6e8f16f9deea1dce5b93278edfc2a0dd49aae97c5cf31c65d10ec35928e82b32
// input: apps/web/app/(main)/admin/channel-quota/page.tsx 25c72ef5d0e1e55bac39a871b20aef7aee4cf6302ce267a653b4c7d3030b3b0d
// input: apps/web/app/(main)/admin/circles/dynamics/page.tsx f69ee4f3c0dc1e760602e6376d61d838bf1c202db1047d88ff15c68819a8bf41
// input: apps/web/app/(main)/admin/circles/page.tsx c9e49d6abbb66fddfc2ae98060221497d171cc4be6adc7c9a9b649af92186ba0
// input: apps/web/app/(main)/admin/clawdbot/analytics/page.tsx 8bff6c5a971b576cff547beb927f2ed129d4930b9869c26fac7b2198717dd624
// input: apps/web/app/(main)/admin/clawdbot/bots/page.tsx 0258d0577b53dbbf967c5907314ee77f671a70a5240efd11f6a0655a0b26f215
// input: apps/web/app/(main)/admin/clawdbot/health/page.tsx 25a0b1960e1268edab0ccc1ccb11870f67e9ba4bc5c51d1cfec307f5689032a6
// input: apps/web/app/(main)/admin/clawdbot/messages/page.tsx 0f4a8c7ddf1dfa23762e01259cde57c8b6bd367227977cec67ca86b3c6c11e76
// input: apps/web/app/(main)/admin/clawdbot/page.tsx 22a61f4429ba78fb65c19f5c35887376466497dd23c8064d0e208361b009a2b8
// input: apps/web/app/(main)/admin/clawdbot/permissions/page.tsx a27c0cf6bbed8434d1b5671517e46efd6aaf1f00889dd23d9010f14a5cb674bd
// input: apps/web/app/(main)/admin/clawdbot/sessions/page.tsx bd8ed644d9a0bddfccc3fc0b518c5ef0c0a5bb8ced559a256e67344aa883b56f
// input: apps/web/app/(main)/admin/clawdbot/tools/page.tsx cb3a654a3f1be9a4b6286789a1a16986eed684f036317d1f9e4a1c72d86f8af1
// input: apps/web/app/(main)/admin/comment-logs/page.tsx 41681340d2b5d51fa229e08cc344fde68885f95ec7c0f6ea915b6e2516aa7383
// input: apps/web/app/(main)/admin/comments/page.tsx 89f1d7ffa3bd5486f99a34e9817153cc5061a8889034ab3a965b50ce0e3ee7d2
// input: apps/web/app/(main)/admin/configs-spec/page.tsx df63f63712635ed77b71dfde6211962d02fa9b520a872c7782d3f0361be8e283
// input: apps/web/app/(main)/admin/configs/page.tsx 3f4dfef1267c578a6dd991496fd01a2b92528792e6f30f8c7d6ff4206080ba84
// input: apps/web/app/(main)/admin/contact/page.tsx b32aff09b62ad9a7f7f76eb3087f1499cb2c3548224c0215f5c75ffd69c53fe5
// input: apps/web/app/(main)/admin/crew/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/crew/page.tsx db3747888d3591d5f460096e9b501619a6e9f6d07918f6a83ffe7965dc9b6185
// input: apps/web/app/(main)/admin/customer-service/page.tsx 039121a4cf216f7d9965cb2b0216e895cc4073c6fc57ca2a43c212a492fe3cbc
// input: apps/web/app/(main)/admin/dashboard-stat/page.tsx 87545074914aedce8f358c8e84575b7126dc5043429a787872153aebaa28cb7a
// input: apps/web/app/(main)/admin/database-optimization/page.tsx d714950c7822ee6ae930b3a82059daa29f1bda72301ea2c39517ca847fb80417
// input: apps/web/app/(main)/admin/demand-audit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/demand-audit/page.tsx 3adf6d6d8b9e30ef59999da285d66e50903d608f6a092fce5e3ae5c01102d659
// input: apps/web/app/(main)/admin/demand-square/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/demand-square/page.tsx 4822c5d4a26ae1aee236887ecf44dfb49086b616a1b8901d5372df9b485eb71b
// input: apps/web/app/(main)/admin/deploy-diagnosis/page.tsx 4951200e0e0b74e0fae9a5ec4e19190192dcac7e4b64f40d3895bdecc32e970b
// input: apps/web/app/(main)/admin/developer-link/page.tsx 8e55b00b63c3f7f379701ccca4fb2f2642754f6d82c1e5f233c32cc59dc5a3d0
// input: apps/web/app/(main)/admin/developer/page.tsx dc02fd2f9b1d2e13a5c7f2800e016dfb27691d32bf2871212df50bf0987a0811
// input: apps/web/app/(main)/admin/dict/page.tsx b399a36b75619589e3ae8dc895a5c4c55d3a0f35f8bee7c39a5a5f49922e82e6
// input: apps/web/app/(main)/admin/distribution/orders/page.tsx bd910c10be1a3d49534cc9153bba15a3f8d886606d38f7586b837a7e0cbd6b96
// input: apps/web/app/(main)/admin/distribution/page.tsx d9484c47e49a57d2baea1f999145cb9e340f9f2748eba0b4e3ec19764610caee
// input: apps/web/app/(main)/admin/distribution/rules/page.tsx 61ff1e4d6996944a5c65f3911db778657b6b09a5894b7f29c4082ab11e5cd1c7
// input: apps/web/app/(main)/admin/distribution/settlements/page.tsx 899f766142b51b0a9c1f16c69826c5049ec2b37008e06c2c5be5759aac14ba1f
// input: apps/web/app/(main)/admin/distribution/withdrawals/page.tsx a1b4fc61b9e0a03045490dc8b0ab55e91ceb3e611ed2dc3fcafd57cf2e592e9d
// input: apps/web/app/(main)/admin/docs/page.tsx 0125830abc34d023e007ef4fc1f50c09af684ca6e086f737b8029efaa4e27862
// input: apps/web/app/(main)/admin/downloads/page.tsx d916c32ba962c6644822e625ca3d26b7929a66212f0aa7624314c1bd95ebad29
// input: apps/web/app/(main)/admin/edu-settings/page.tsx 6e4f1709f5ce71f0afb4147431b28b18967099e89be413a4cbcbeb55d4fc718a
// input: apps/web/app/(main)/admin/edu/answer/card/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/answer/online/page.tsx 9c8370453b5f4b842131bb8ccfd54064f9790edf98c9cabf16472f235475ab2e
// input: apps/web/app/(main)/admin/edu/answer/page.tsx 6c81013b5d68c42d4325bb962aa4b8658d4c2927621f80fd1cd0bad151534037
// input: apps/web/app/(main)/admin/edu/answer/programming/page.tsx 44ae9387c74d9dcb77387c8d3f1a122f5a647dd62b940949121cc1fe399a994c
// input: apps/web/app/(main)/admin/edu/certificate/issued/page.tsx 57f7a624408359143fd9ec9f616c056d45891e6e3bff5a3e75067be25e244ce0
// input: apps/web/app/(main)/admin/edu/certificate/page.tsx d6e99d4f609dfcea156db1d0a30b7d8945d5a4cb4cbac7689d2f6d09b0462007
// input: apps/web/app/(main)/admin/edu/certificate/templates/page.tsx 29444a8ea2d50118d0891a0a85ae49adb211eeff11b2beb4a541f26671c1708c
// input: apps/web/app/(main)/admin/edu/class/members/page.tsx b30a6e73445e724df0248391e433ba1b695a34df17d86ee8b0305a4c3057677d
// input: apps/web/app/(main)/admin/edu/class/page.tsx fa349efc3913e0eb8b81e545b5342a08e527376865dd62b95219d7559dc17b31
// input: apps/web/app/(main)/admin/edu/class/schedule/page.tsx 7f0b5e6857f58048f1510db8040ef130467d854549cfb743636f0b282bfef84d
// input: apps/web/app/(main)/admin/edu/course/audit/page.tsx c227b301af4f1a5482a6d74b28640c715b327de56775096d9c25c68d088db77e
// input: apps/web/app/(main)/admin/edu/course/categories/page.tsx 98b70206f6b702665f7bd6ee7a5cc7c05651f94ac5928e21c84ed813bcbd238e
// input: apps/web/app/(main)/admin/edu/course/chapters/page.tsx d3748e9e219776aa38582e3ed5e813cebedaa1c7ced96f4c2c05bb2ed2d2d84f
// input: apps/web/app/(main)/admin/edu/course/page.tsx b546bff8a055e1f9984b69673114851b48a9e84e9fc3e894a7b7ef2e8259e5a8
// input: apps/web/app/(main)/admin/edu/course/pay/page.tsx 1b71026488037c1062882d17d559c783d3a829b936065fdb90af340f0d64bc3e
// input: apps/web/app/(main)/admin/edu/course/platform-log/page.tsx c50ed06984d027f80edbeacdb9d2468ec8607487fc0f8a30b147b76ae5c6193b
// input: apps/web/app/(main)/admin/edu/course/trash/page.tsx 7bc23a40903f3335f196acf3e32addf6aad6bbf2816dd9775daaede40cb7ef79
// input: apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx 8a6c626ba42be5ab3370b49f37a15241da5b99ac7545a5b0a8db90b023beffe1
// input: apps/web/app/(main)/admin/edu/exam/categories/page.tsx c0d7f901f47b156b2fabc119df31422da012ae5c2af0c4a0df474836555ff704
// input: apps/web/app/(main)/admin/edu/exam/grades/page.tsx e80d1603403daf5410dd1bb8befe328aa83de6ea77eaf5a3aa13d5d633a12011
// input: apps/web/app/(main)/admin/edu/exam/page.tsx bf27faa68751dafd8e7cb7418f37c4b3e74786d0ab6669b9d5dca36f769013cd
// input: apps/web/app/(main)/admin/edu/exam/papers-manual/page.tsx 492433153a677b0918675fc48beb75c7b7a58125b16bb57c5fc09c9ca733729f
// input: apps/web/app/(main)/admin/edu/exam/papers-random/page.tsx cebf6e01b0c9d19e94a032e995172680321f07ecf0e05889156cf9d5be03429f
// input: apps/web/app/(main)/admin/edu/exam/papers-template/page.tsx 7c707b993f374a46fa8ed6df417e639ea77b2c54574fbaf78fc3424ffb30ba77
// input: apps/web/app/(main)/admin/edu/exam/questions/[type]/page.tsx c5c8fa3d65e42ebb2952ae0b71ed59094fddb8a0c1210b97265dd7022896c787
// input: apps/web/app/(main)/admin/edu/exam/questions/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/exam/ranking/page.tsx 178e4c61f72d58114748f7c84310f6e57215fe2e4e368b6034264063a87966c0
// input: apps/web/app/(main)/admin/edu/exam/records/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/finance/invoices/page.tsx 4f8ffdc422b53f3ced40e54b9b44955f679d459e88f4bf2b339fc7c1f1d190ed
// input: apps/web/app/(main)/admin/edu/finance/page.tsx a41094ccb83de3b172d61bc56d21a870b83630865af4ac31c127b6bbf13c8488
// input: apps/web/app/(main)/admin/edu/finance/statistics/page.tsx 5c202d80fe7386bfb3f41496eda91bebd143825dbcf96a9cb00318c56f7e8b74
// input: apps/web/app/(main)/admin/edu/learn/community/page.tsx 3ae110f848de074844090b1b9e943c38d48beaf4ee9afd430744f30fef051cf7
// input: apps/web/app/(main)/admin/edu/learn/homework/page.tsx 62fcb7e149777144efdcfefafee3b01c32de6de89aa4f5c1fae9d495e159abef
// input: apps/web/app/(main)/admin/edu/learn/live/page.tsx aa62a30293ac6486c464c701c0826ace94ef83564d63a604b457aa137daf570a
// input: apps/web/app/(main)/admin/edu/learn/maps/page.tsx cdbf44c09560c8164240d063fafb99dab529c72185a6cb48ecc6ee02053dbca3
// input: apps/web/app/(main)/admin/edu/learn/materials/page.tsx ca67e4e37db41b722964489b81af30226ebc573b1e8a3c479d7418cdba0080f6
// input: apps/web/app/(main)/admin/edu/learn/page.tsx c6c7d9c89314cb5331aeef7927366877986732f1549235c49e935f6479d0ae5f
// input: apps/web/app/(main)/admin/edu/learn/plan/page.tsx 2c399fe317727d7efe786a0f1a5026ed658c4d7d806e77ddc5481f151c0148b2
// input: apps/web/app/(main)/admin/edu/learn/progress/page.tsx 2d1a32c3408bb723f905bba859af4a2e148668078d52c7aeeeb91a1948797b37
// input: apps/web/app/(main)/admin/edu/learn/ranking/page.tsx 8f77de4c1ff6a6278ca0088f67b86dd29a9f00fb0c81ce9910ab33481b088efe
// input: apps/web/app/(main)/admin/edu/learn/recorded/page.tsx 27cd9b0a61aaf2d6619214a60e4203d1ee5093bdc952a89e9bed99e9e9de4193
// input: apps/web/app/(main)/admin/edu/learn/records/page.tsx 3afc1ec78bd0b994c0536b63e4ebde25b0b97baf64bf9bcdce2746775eaa5fc9
// input: apps/web/app/(main)/admin/edu/learn/remind/page.tsx 05a87cc39ba833e84942d135716e88c34bf032560df2efadb469eb061bd69ac5
// input: apps/web/app/(main)/admin/edu/learn/signup-batch/page.tsx 505a7a3ba702dfd7cc48908d7c71e55deeaeb96c0a1d04572dadab8511bed1a1
// input: apps/web/app/(main)/admin/edu/learn/signup-batchlesson/page.tsx 5265ddfc715171ce9cb0cd908c31c4603e598e309f0c82a757f145554b162cf6
// input: apps/web/app/(main)/admin/edu/learn/topics/page.tsx a99e0e0eda500944b59dba880c5d236d2585b5292a9698bfb584c9f34a9c54b5
// input: apps/web/app/(main)/admin/edu/organization/page.tsx b6b281c0754dbfa215f39cb425e812175c61a2437a4ca837b8ebc0b5c4e24121
// input: apps/web/app/(main)/admin/edu/page.tsx aa17d2727bb10f836a234d071402083bf641459d431bf6475ce4d231e3907cac
// input: apps/web/app/(main)/admin/edu/platform/page.tsx b1e9dfa0c07f32c2ba802d8e750196796380fce1b9e4129806738f89372d1cb9
// input: apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx 4aad75fea8d10604b38f9735d7049b6ed6fc974b788b8cc9d04e14abe1a3c97a
// input: apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx 4b5ccac2ffe11d2f4aeeded2aea466740fafdac06c09e706013c7bb976f6b77a
// input: apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx 81458d8d292b3d60f223591a5ad6bd92e7adcfa068926382969e0e241aaf9dd4
// input: apps/web/app/(main)/admin/edu/reports/signup/page.tsx 7f28d86591c8d0c32e8e15b54fd9a04c68dd109f1daead34f8e0d64d3c6946f0
// input: apps/web/app/(main)/admin/edu/student/detail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/student/levels/page.tsx c31c05fbcdac2cc6d9ab26069f637166ea48171daa346573f4e3886700dbbfd2
// input: apps/web/app/(main)/admin/edu/student/page.tsx 2258190b9e7a2af363e413ff4242a4f87059329fdcb5f194562eb63b0c095412
// input: apps/web/app/(main)/admin/edu/teacher/detail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/teacher/page.tsx e870ae96bfadad4c1c421fb127ec224724524c73dd3db3c5367c5b71740104fa
// input: apps/web/app/(main)/admin/edu/teacher/review/page.tsx 2ca4c758fbf17c71851c8f2ca7a3048029603455fc707b34b5309bdc0082b2be
// input: apps/web/app/(main)/admin/edu/user-platform/page.tsx 7709d2d476b739152814a0f26c45cd20d36791c85ffd981a91b05dfdbba6f642
// input: apps/web/app/(main)/admin/edu/zhs-identity/page.tsx 27cefd8b64a0d82ec1dfdefa281a6626124d5f71e67c6f2b2b5906be3e23ae64
// input: apps/web/app/(main)/admin/error-dashboard/page.tsx 9b419e164548e2af419c81235bd921c6256e3805d143f6eacc4fa2367538d709
// input: apps/web/app/(main)/admin/event-bus-monitor/page.tsx 6147a3dbf0ca3edcea9dcb5faf05bd524580cafcf46eee3a66b705210056722a
// input: apps/web/app/(main)/admin/events/page.tsx 3102d100b48c69dd06f044b5557ae311bd7ea93f0bfdf081cec214dac2b8b4e9
// input: apps/web/app/(main)/admin/exam-marking/page.tsx ab7742d01b1c4e69ebf00e2e8c8b71a674bb032a5ca22083dba83b5113aa08ea
// input: apps/web/app/(main)/admin/exam/categories/page.tsx 163ac24e26aa4dcefd23ba2fc6d7ede84c2e149524faf2e92a1e1cdcfdf3b36f
// input: apps/web/app/(main)/admin/exam/page.tsx c17fbde2106303907f3139a30fff39641a9ded4071e956b6cebeadbbdd16a104
// input: apps/web/app/(main)/admin/exam/questions/page.tsx 66edcb2907e55a9a47d1d60a878233400949c085414f803b81c61bf99098e66b
// input: apps/web/app/(main)/admin/exam/records/page.tsx 66edcb2907e55a9a47d1d60a878233400949c085414f803b81c61bf99098e66b
// input: apps/web/app/(main)/admin/exchange-rates/page.tsx ab2457a268b96012201fa5418d15858fb86037967cb0c2a7147c35f795439ba3
// input: apps/web/app/(main)/admin/feedbacks/page.tsx 2ebe8a0930e86b9d4a570535ab05debaea54c63e7e3e2113041e768cb6fa23da
// input: apps/web/app/(main)/admin/fin-accounting/page.tsx c2e8bd576d0658fc2163c6a8b6e5ffa7ec8ead72f8613aabf05baa65a4bcb9a3
// input: apps/web/app/(main)/admin/finance-ai/page.tsx 361e760d45f55e39491f0eb036d4be829382b6e2c4676079898b8546840ec52e
// input: apps/web/app/(main)/admin/gen-apps/reports/page.tsx c30de7654a0824baca1e6f34ff8973c6ed338242e843da5b81db505ce0b03d2b
// input: apps/web/app/(main)/admin/gen-ui/ai/page.tsx eb820397218ad61c9a3f1f37d080275c699fff286b11b8a70138bf8db455cee5
// input: apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx 8df6d669ab04bca6577ea61e49530662d4ffad3f4e82795461ea1ce48c672dda
// input: apps/web/app/(main)/admin/gen-ui/drift/page.tsx d3bd0d5026a561c5a4f1b6818c6cfa11ed0f09759fd82289148742ea6509dbc2
// input: apps/web/app/(main)/admin/gen-ui/page.tsx fb38fae66fd8178b9915d586f07a0c11a91578b6b5ed584026c0842caf96a6fb
// input: apps/web/app/(main)/admin/gen-ui/preview/page.tsx baecc8d4514957b46b050d95dc97135d43541b7bfbf38eb34956b96df9a48571
// input: apps/web/app/(main)/admin/gen/[specId]/page.tsx 51c29344984a7672e1919eb71f1fb42f46ebc0631fe7d21964b2056071cdbd4f
// input: apps/web/app/(main)/admin/github-app/page.tsx 8f85f3fbd29053db6043f050e98344666231c43a9f6d6899c6c342d89b08e410
// input: apps/web/app/(main)/admin/gray-release/page.tsx 692cef22ba7bdc599c08930e247167eed70c99ae0861e49b4771158385cfe3a5
// input: apps/web/app/(main)/admin/help/page.tsx 6355809b60167e903124855dfad930912fc86c3f224ca3ffded662a40c5c91c1
// input: apps/web/app/(main)/admin/home-schema/page.tsx f912eb867ab90d60f7bd0db674d0c2af25594863633912ea2bafd6471997b04e
// input: apps/web/app/(main)/admin/hr-approval/page.tsx 766ffdb4dc1e8a05d427cb5d2bf5ef556d02dc3e6dcb73a01ec42b43107e85e8
// input: apps/web/app/(main)/admin/hr-attendance/page.tsx 8cccd4416dc371674572a6e8df8d72af5ebf13489d5f66043662b39aa2ab95bb
// input: apps/web/app/(main)/admin/hr-data/page.tsx fc53e443d8ee7a7e1be4cef2f7e9a5fdb973043a69f3ef09075f462ca999fe54
// input: apps/web/app/(main)/admin/hr-lifecycle/page.tsx c54f8b4a014a688eaf4e85a0bd9633ff76b66dd5b069a129db40834692777b75
// input: apps/web/app/(main)/admin/i18n-dashboard/compare/page.tsx fda09df8e130d47a877d48e3de495c68111331ed30eae9e6e3ed802dfcbadf7e
// input: apps/web/app/(main)/admin/i18n-dashboard/missing/page.tsx 3467bdfba191d6cd8f817310e6e8ef38a8c9e374fdaf52dc2e1e67fa6831cbdd
// input: apps/web/app/(main)/admin/i18n-dashboard/page.tsx 22f407898cdb916db67fa6fbbf1ac83b5a4c409be286c27277d221f425b72556
// input: apps/web/app/(main)/admin/identity-proportion/page.tsx 57ec3e5a40916993feaed03acf47960d49d36e43764d507f33a1d2f3c94c13f8
// input: apps/web/app/(main)/admin/im-channels/page.tsx 186fbc488dcad0bab1a1ad4b7c7ea52355a0dc43c16e5089c65ac6058a17f467
// input: apps/web/app/(main)/admin/integrations/page.tsx 9b1cf289f15de6094db2780e0ab72231f3771270b0c4a56302669453840c581e
// input: apps/web/app/(main)/admin/invoices/applications/page.tsx 8e4d58c670e1ca40fe61c82f5c542e4710e8be4333dbe51efe598d97ce6e1412
// input: apps/web/app/(main)/admin/invoices/page.tsx 0b77dc0f15772eb9186a77c48b99567863f4901d837af148dfdfff57364cafca
// input: apps/web/app/(main)/admin/invoices/titles/page.tsx b333157b1950d5c386c1928962f3f931c0cb248cfd74efbc99d34d7f953c9cbb
// input: apps/web/app/(main)/admin/knowledge-rag/page.tsx 333ff6e494eb2ba06bda8aa27fc10a5c6ad4b4f2bac781b8330dbc128321b28d
// input: apps/web/app/(main)/admin/learn/categories/page.tsx 13bc96b6f834b3492c343b81a67d7980e30cfa7fe39b8650e850993820937512
// input: apps/web/app/(main)/admin/learn/chapters/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/learn/page.tsx 701818f754e8ca93bcbe9f58052a2f7b047e00430e624188494015b56e262c31
// input: apps/web/app/(main)/admin/learn/signups/page.tsx ffafe481ab648fc5f229c1caa08711643f8ba01e4cd94e8de0b9d77eac00c4da
// input: apps/web/app/(main)/admin/learn/topic/category/page.tsx 6b821bcf0724ecee08f6b1d3fffcadcbbf06b3ad1ccd6bca3afd56a285db9eee
// input: apps/web/app/(main)/admin/live/categories/page.tsx 79a1cc0d600581d79efe1e5eae26dda54b56022bb74b0c14a35dc2d30e72a892
// input: apps/web/app/(main)/admin/live/lecturers/page.tsx 43135c26cbff2899554093a4450e67355144f4d2a0787d2d6532cc0c3de6c590
// input: apps/web/app/(main)/admin/live/page.tsx 396d686dee68edc57a6b642a5aa141dd6d6a5a354312e8e240b56b18b77996b3
// input: apps/web/app/(main)/admin/login-logs/page.tsx 83cd501f61baf887a8efb60b51daa8ed8a516cf742357681c28973c9df4d4434
// input: apps/web/app/(main)/admin/logs/page.tsx 4ac38c334b0a944f03dde94acd492b5b5127499aa9a57512ef3273663776d181
// input: apps/web/app/(main)/admin/lottery/page.tsx a85b3cb78b318ae57a359a49b2ee232198cfab7424a83441107b02d4b89dc376
// input: apps/web/app/(main)/admin/member-groups/page.tsx 11b58cbec0f2428d1188f7c38e03b573b1c1c35ee3a68e119fb36f67364b0d11
// input: apps/web/app/(main)/admin/member/blacklist/page.tsx 7a135c07ae3ae95d117e744815236443a195e710c5fc11e11dc886e5c0a83209
// input: apps/web/app/(main)/admin/member/companies/page.tsx 0900cadd2381dd18ec3413d01131097aa4093e53c5d3f383270f67a104c7cec8
// input: apps/web/app/(main)/admin/member/company-types/page.tsx 44f6705062a25e3370f3295215fcd63ad7bdac38754ac0bc0ee9459bc3a6e97c
// input: apps/web/app/(main)/admin/member/departments/page.tsx de9681e53662a94196da90b282670077840152e48fa432b314d9395cada17e84
// input: apps/web/app/(main)/admin/member/logs/page.tsx 950b50bc8ac05d9221fdaaf9e353dfbe674a43abfbc207f950f48e165c7a2500
// input: apps/web/app/(main)/admin/member/permissions/page.tsx 252480d8135d30f7c99b7f9d038d47882a8cb26c303b42433298e895428f2eb1
// input: apps/web/app/(main)/admin/member/roles/page.tsx 687a98f98a25f9b657d95bc18134dce11385ae901b06856dab268f3d4b8d6a4e
// input: apps/web/app/(main)/admin/member/unaudited/page.tsx 33529ecfb73520091c13e62bc67819ef2a9b938d566a4e78d8bb0c98099aad34
// input: apps/web/app/(main)/admin/member/users/page.tsx 2c14de761d054515322432aabd37836062420a2516d3fa85ffc935299ca390c9
// input: apps/web/app/(main)/admin/members/levels/page.tsx aaa4dc9d13a3438be96f4e00fdb21125dd42ab3903a8593bfa6a4f735b6f2a74
// input: apps/web/app/(main)/admin/members/page.tsx d839b515801e2dc163585ce66060e1bd4ace6c79ff2c34ffc39d3bd26c5e02ff
// input: apps/web/app/(main)/admin/menu-permission/page.tsx c66202960c43863b8101f8fb2d3d2022783bb5972ad4b2d6fc35bfe5406ad663
// input: apps/web/app/(main)/admin/menu/page.tsx 71e5f09a302642e12bbb79ae52d04ec7451c1424768cc45c87e00633545d8357
// input: apps/web/app/(main)/admin/message-overview/page.tsx e329037d0ca6c97e9ac65bbd685c4c30c214903b793536a577212be8dd65b8d1
// input: apps/web/app/(main)/admin/message-templates/page.tsx 22a511836f1f39f91fa7373d7ec067c3e32c6e56c1cfc2d60e063de224ae70ee
// input: apps/web/app/(main)/admin/meta-learner/page.tsx b1246cd76c2d0ff8e4ea76fbf6fb7b463211f40fd11f8ded40fb3623ecdba227
// input: apps/web/app/(main)/admin/mobile-adapter/page.tsx 709a21e4a43a557e84efd5e12955a22468212c916139c86a9ff4aa1671248d61
// input: apps/web/app/(main)/admin/model-pricing-console/page.tsx 2a4c2a934b9308154b0c8287e4fd277fac944566f206110872632269ac60de9c
// input: apps/web/app/(main)/admin/model-pricing/page.tsx 71e0d57b40925166ae387bad74088bbcf33795ad54e8ad4027eb75cd65caefd2
// input: apps/web/app/(main)/admin/monetization/page.tsx c4afda88c241db756077359437a679b41985821a7beb857a296985673726a96a
// input: apps/web/app/(main)/admin/monitor/alerts/page.tsx 286a26f2713bf833564704fdc776544e39a0fc819d18036edbc547261f7785d8
// input: apps/web/app/(main)/admin/monitor/dashboard/page.tsx 5c6f8653dedfae7880c3391f69c4140aa719504a7c57c87938d18a860b0580a5
// input: apps/web/app/(main)/admin/monitor/funnel/page.tsx 9a7b576b63136cea2624662618ae7320d3772fbb93e7e82d075ed48c647646ae
// input: apps/web/app/(main)/admin/monitor/panels/page.tsx 1861dc61d38c1f6591cc19d236c37b29e781a9c2642470bdcad83b1d189cf85b
// input: apps/web/app/(main)/admin/monitor/wallboard/page.tsx e5d8a24e7151ed7e6cd96ad92b4d090fe32fa779bd1622f601b7630c5b6b17b8
// input: apps/web/app/(main)/admin/monitoring-dashboard/page.tsx 9ddf9ac8836df0936ac237cd530ad8dd23c3545368a924b099f3d417c77389cf
// input: apps/web/app/(main)/admin/news/categories/page.tsx 1d75475391850a660290ffd021ad2a140f4c84a6418ef73a9a9039d5c698e26a
// input: apps/web/app/(main)/admin/news/page.tsx a742259eabd707bbb640beb5fc9af98a48aac47cc83d7b68708584b7d83ae920
// input: apps/web/app/(main)/admin/notification-channels/page.tsx 9c5aba029251581591dd172fa881eb8922e1c88ee27b9d541df2fb80ed894ff3
// input: apps/web/app/(main)/admin/notification-dispatch/page.tsx 72110e19238555a69726c747a46c80e77d64cf90cb25bcdd0fe7c8de810ba499
// input: apps/web/app/(main)/admin/notification-logs/page.tsx fc0daa448f5385f82d41b6cfe3c6aaa0f0223a06172d990d11bc1d7a19c0a8a2
// input: apps/web/app/(main)/admin/notification-preferences/page.tsx 6154a6179883548ddfe255169a6443b283be74686c7d58ed303d12e9c809d520
// input: apps/web/app/(main)/admin/oauth-apps/page.tsx 972060269ac7af5912a465022ae3446de8525d1878bfbb9d58c3ad9d48fb7361
// input: apps/web/app/(main)/admin/oauth-audit-dashboard/page.tsx 02af034d94ec2e9120baf2f3cf694e804b994606e42e686bbf8db97468658d89
// input: apps/web/app/(main)/admin/oauth/apps/page.tsx 100ba4c982ae38bdc079747b851f14f4ae073e79c68be3e94618cbdc9f471bc8
// input: apps/web/app/(main)/admin/oauth/audit/page.tsx 9afe1e9d85ddf792e6212e31136cb0a0bf71073b86d902c2e45fd4652e4c4b67
// input: apps/web/app/(main)/admin/oauth/tokens/page.tsx 6b414e045ed73f5ac2de7d2de2b553c2ce893f24eed9fded9f0cb696ea0ba33c
// input: apps/web/app/(main)/admin/online-users/page.tsx 6ad0f67c335fee353bda30f10a3e1f5ab38ca611c9ec5f1ea9598854783a7fd5
// input: apps/web/app/(main)/admin/operlog/page.tsx e1e1a0837b9581914aeeae63da4c8af3b2714a7f2359d1633f022e73ebb867a8
// input: apps/web/app/(main)/admin/orders/page.tsx 0a4bdffe2c606e83db135d8f1cef6b14d89cf55529841d06046842e8687ee1c7
// input: apps/web/app/(main)/admin/org-governance/page.tsx 4056f52545e55fc7bababf3e9b50a842b72e796370f987db57eddb13e2891d51
// input: apps/web/app/(main)/admin/oss-config/page.tsx 078eb77043b625022b7266fc3a475fe79087a5b6eb1d54fe5b017f1590dcd95c
// input: apps/web/app/(main)/admin/oss/files/page.tsx c8ecc8ab1de27ffb9e3be409ee6306a3895aa7ce7933adc0c222942c2cbdee08
// input: apps/web/app/(main)/admin/oss/page.tsx 58b73d86351998edfc6ac9f30d4d773bf958e7f0ba91042217f57b9ea8dc1084
// input: apps/web/app/(main)/admin/page.tsx d06b47b76f357b7793b46765028c047c0f7fed0e46761299c05066f2c97c00ac
// input: apps/web/app/(main)/admin/performance-dashboard/page.tsx 5109b28fb52e96a5f14f9eb294303cf572c2ec34d0a89a07b484466355c84155
// input: apps/web/app/(main)/admin/permissions/page.tsx 98ccb07b3b1208dde796d9edba7853a45b9444a6ef0b456229d96324ce4fbc70
// input: apps/web/app/(main)/admin/plugins-stats/page.tsx 9645747484442a2dbcd221d86b20948f0075beb7af424a4a5a2ea9c00455f212
// input: apps/web/app/(main)/admin/point/page.tsx 1a121c79e7d3d6bfcaef0bd212e400b4040447e9b3999db098cfb4fd7cbac9b3
// input: apps/web/app/(main)/admin/point/records/page.tsx 33c2f5f0cd79bff7a0e9eed4aa634da09fc3604836dcbb2d3b741b5e2bfb97c2
// input: apps/web/app/(main)/admin/point/rules/page.tsx 2ec8f3f814c8a82d7a01c3a7590fd2c8c5650edf0aeed0f4382ac9925a6241bf
// input: apps/web/app/(main)/admin/points-mall/page.tsx fb6bd4ca9a2e4de4399889b80642c90caf3553756abeb9e2c5fe1cbeb57b7f03
// input: apps/web/app/(main)/admin/post/page.tsx 3172c614ed1529b71d41e9ef182c96c27ae33869d6c31fe5247efb9582c83973
// input: apps/web/app/(main)/admin/private-letters/page.tsx 51e7b93dfe20fa67566fd9bf16bac7137c21bd0cb25eeec4c009c4bf5664b159
// input: apps/web/app/(main)/admin/product-identity/page.tsx b4ebef022347f37a4fa09a1df3821a505361efee557752eb08d0818c4ff8f422
// input: apps/web/app/(main)/admin/projects/page.tsx 57421e2ade1cd0513b69729cac3c8370a23c75c452eb6cb152528b30a92cf68f
// input: apps/web/app/(main)/admin/promotion-rule/page.tsx 2d57be7bd3ed063a5ea7c673dc6b5125e83a348698213c2b0783f3d77a1edce6
// input: apps/web/app/(main)/admin/providers-health/page.tsx 9c398ef3e5de763a1fb742de3a7c4ee5bc9dc0b2ecd7be36cdb1492c1fd0e660
// input: apps/web/app/(main)/admin/realname-audit/page.tsx 4b155fd182fd9e841c7655939aeaedbbe36f9fd0354820693a88a642d4631cc1
// input: apps/web/app/(main)/admin/recommendation-config/page.tsx 6294344e86ce2fabc082b708471ebc17ce311d9d6787d8a51a441af9ca279b8d
// input: apps/web/app/(main)/admin/redis-monitor/page.tsx 6196089425ba12ef83551991230ded2be893534793811f41f7c4a8b4ce8bca93
// input: apps/web/app/(main)/admin/refund/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/refund/page.tsx 5c084eb3a42d57d1826cac0f9fd6db1db0a86b717c34422612f2ff1c98522e42
// input: apps/web/app/(main)/admin/relay-param-ops/page.tsx ee47bf6475312744e2256ffee0c8241592c4b7aa6fe6fc91d185a4b05cf4368d
// input: apps/web/app/(main)/admin/relay/account-pool/page.tsx 5446a615f967ccd64e88960f5a954f6dbeaeae50077ce3d99992fc9bd10d38d4
// input: apps/web/app/(main)/admin/relay/account-proxy/page.tsx 3edc2c8bd079f441be23287ca04678304875268cc1448468a1aa2d809fa5695e
// input: apps/web/app/(main)/admin/relay/alert-rules/page.tsx 651aaae19f49f07b7d029593f4cfd8f5d20c51d6ce4d59981466b282493546c3
// input: apps/web/app/(main)/admin/relay/auth-sessions/page.tsx 8a055a21dfd2a0e7cf910c3e198ccf7ddc623263ad95c72ed0c56a780b9912f2
// input: apps/web/app/(main)/admin/relay/capacity/page.tsx c54e5af50078fd02f937c042ee78bb3c1e2c58bac81f0c989de277e3b88b0200
// input: apps/web/app/(main)/admin/relay/channels/page.tsx 4671c2187e9a1004a31c8c6ad8baf22f5d74f681796b0b7ca8b4cb5e7286c8f2
// input: apps/web/app/(main)/admin/relay/data-management/page.tsx af2b536d528d3a815a68682c0dacaff01f79d780cea7fd6378309361956b5dd8
// input: apps/web/app/(main)/admin/relay/discovery/page.tsx 486fa88c34bec554d462c7ca0187749189b4eb76ec16d220befc0e0ff31ca8ee
// input: apps/web/app/(main)/admin/relay/enterprise/page.tsx 4b3d84695d2bcdc1f7c91dac5d31b4cb0c595e15d21aee3a4eb3998cc18b9132
// input: apps/web/app/(main)/admin/relay/error-rules/page.tsx 0ec9969cb7e8285968c631f5a2cb3d23a40df4b71ce20b63120d60db3bd269cb
// input: apps/web/app/(main)/admin/relay/insights/page.tsx fcec6b171cd9d90f907c514f5fa268479d468b379129c90cdb623455b045d98a
// input: apps/web/app/(main)/admin/relay/key-pool/page.tsx ae34d0e2b1c01ea1f2742f6673bbd96c113b50deb3d976e66e3771f3b8b93856
// input: apps/web/app/(main)/admin/relay/key-scheduling/page.tsx a579aecc646a25d6835ad9da6e91633ccdc5bfd5fdfd92123a769a0eefc4f7a8
// input: apps/web/app/(main)/admin/relay/logs/page.tsx a4deb0923904b9776db26321e581bab4148d1017973437dd1897e01be189a7f3
// input: apps/web/app/(main)/admin/relay/models/page.tsx 789524f9eb30ed23e2be877468246239880b122d22a399895abe4aeeb324a4a0
// input: apps/web/app/(main)/admin/relay/overview/page.tsx f93b8e301ab78846028c36130f11540591acd35b7c033d796b27ef37f6f9313d
// input: apps/web/app/(main)/admin/relay/page.tsx 94b8955ec87055ccb6aa38bca8d5a62f66ea885aeac993d1c7ca4288877611b7
// input: apps/web/app/(main)/admin/relay/peak-pricing/page.tsx 7c93ab9bc307a8633e6a9924129487d2162ae98411cdfa2081162ae26e9d1e14
// input: apps/web/app/(main)/admin/relay/plugins/page.tsx cba2c868ca63e1581f8ed823e5a08da7e52ccb3689300d6d58a43edf8dc49c10
// input: apps/web/app/(main)/admin/relay/prompt-audit/page.tsx e4e33f5238ba623fa3597b8dd435f48a6701bf7ae2beebd92b49647eea2b0d50
// input: apps/web/app/(main)/admin/relay/tasks/page.tsx cb94fba2afbf802f2033925d6da6cfe0ff0b6467e4a1ace935b4879e6edfb3b7
// input: apps/web/app/(main)/admin/relay/user-attributes/page.tsx 65f7cf8e75782efa97f22d9ab0161d018a68adc697503a7232614c488c423373
// input: apps/web/app/(main)/admin/resources/categories/page.tsx 5af796cf40f01c11940a753a905928e27857f80e742a562ebeba8bea6a6c9f79
// input: apps/web/app/(main)/admin/resources/page.tsx bd192b5a2fb7387593768527ae019bc687beb4d7274b84a9097ff72bd23f09bb
// input: apps/web/app/(main)/admin/resources/product-categories/page.tsx 25ab45ac3a868c0a9957ca0be6f016f7d4a5dea72979a8d72f68c668a0d6c604
// input: apps/web/app/(main)/admin/resources/products/page.tsx 16700aba202219accf8bb1b6ecd89da2d0398a6abc0c9924b8b9b18a323bf020
// input: apps/web/app/(main)/admin/resources/tags/page.tsx 8c9c78263d1263b506a9f16873687170db8c2b463bdd9cdd8a8d78b0a870bcad
// input: apps/web/app/(main)/admin/revenue-stat/page.tsx 414f998a57098b86233a910f9cab06b1b42cbb8eb128790a50f57997bfdd6efa
// input: apps/web/app/(main)/admin/roles/auth-user/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/roles/page.tsx ced58c0003343d4d614bce73736712f709e6a51d94c537d0433775f3e7a7a133
// input: apps/web/app/(main)/admin/roles/select-user/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/saas/[slug]/backups/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/admin/saas/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/admin/saas/certificates/page.tsx 6a875c1ceebd7a863fb9a0c8fe3f0c46d6760275f843d90948a2a2d9f82e98dd
// input: apps/web/app/(main)/admin/saas/metrics/page.tsx 7a5689d4731d6adbec2d25181c58082f5342a51b18cdef209b5757de774c8f29
// input: apps/web/app/(main)/admin/saas/page.tsx 390585a75f89c05b33e62f17dadca5393cf36fd0124d19c7a05c2f1a51c34f11
// input: apps/web/app/(main)/admin/schedule/logs/page.tsx fa8bf15b1ab3b8c8fe8d52fc0404314f54700d9596f92c70c054821e62f1437a
// input: apps/web/app/(main)/admin/schedule/page.tsx 32ad7d5164d10efd656582a48683bf33f5aa54c941b6cee1118a0c08f7b62573
// input: apps/web/app/(main)/admin/search-hot-words/page.tsx 22ad9dc3d05eb821b0e06f543bef95afd45d90d770e83531d8d8a405e699ecaf
// input: apps/web/app/(main)/admin/security/anomalies/page.tsx 98c0260cc0bd532ffcce3c02e5b0071e10d0c329b310f7611391fd7dea8a2ae6
// input: apps/web/app/(main)/admin/security/ip-reputation/page.tsx 40dccbf60645941e164abba5d86d052aca3b00f1c62e980399f829e2137fda67
// input: apps/web/app/(main)/admin/security/threat-dashboard/page.tsx d4b822b39fba3ac1ad71dab523849c7cd1eca2a91ef01fe6ed325b8014834294
// input: apps/web/app/(main)/admin/sensitive-word/page.tsx 88e0b26c662479470d27b7b4d77b0463a41934f591864b6429d18219845a7ffa
// input: apps/web/app/(main)/admin/sensitive-words/page.tsx 5d8bee99c14750646b47b0a164e99c2779077b740a8f194ae382762968f77b84
// input: apps/web/app/(main)/admin/shop/funds/page.tsx 34b9e89b96a47f6627cdffc75c6036fbd0efaa4568cf576a4f18d226257c74d5
// input: apps/web/app/(main)/admin/shop/payments/page.tsx 1e6ed91d64cd647e48e324e51c6839cbfc51f802a5a34ea03e9ca6feeaae2022
// input: apps/web/app/(main)/admin/shop/products/page.tsx 0698f91db37cc1b9e3d9842f19906ac2ebc5ef6fbd81ff46ffb4990977aaba7f
// input: apps/web/app/(main)/admin/shop/withdrawals/page.tsx 9fd6d279ce927c28b7b4a00ae341f8c547b664ee746a38ffb2e11b817317dda4
// input: apps/web/app/(main)/admin/signin-rule/page.tsx 38359e4259bd3ed3cc4e1ee5a0667db16f8180ef5bb38976fcb9ffc57fb67879
// input: apps/web/app/(main)/admin/site-map/page.tsx d9211e44a7662e56186b61bfd20bc277c282284ca4ef1306b571b7e0995ef7d8
// input: apps/web/app/(main)/admin/skill-batch/page.tsx 39f2ca02b87214ed6fd53448edf0867aa4e7591608b812b1891865d7824e6642
// input: apps/web/app/(main)/admin/skill-categories/page.tsx cd1a3a17a6ea26b3c82ae3773a38c8794823430adf24078cae1845eff813e06a
// input: apps/web/app/(main)/admin/skill-market/page.tsx ac6eb7f415e9fde2db669b96da94df2c51bbf64e3796d6c4b6b8b24a48dbe6fd
// input: apps/web/app/(main)/admin/skill-stats/page.tsx 991e25cff285e901c0c8bbabb82af26832e6570b578daf67686f407f320d8c51
// input: apps/web/app/(main)/admin/skill-versions/page.tsx 2f508287b80cc679d5b7287b5f734724f51c677398981bd2efc36486f6738ace
// input: apps/web/app/(main)/admin/skills/page.tsx 7d5a34a9e9b85637867cd36681cffc53f3c2428e45c49016ae617821641a4751
// input: apps/web/app/(main)/admin/sms-receive/page.tsx 472e2e8d4abe2748ebeb2f272af2ca7609acfd0ac4dadce1fc797b0d0e928eef
// input: apps/web/app/(main)/admin/sms/operations/page.tsx f2811f2c8a42c9a710310741ad26078634897703c75248f234c6343444791796
// input: apps/web/app/(main)/admin/sms/page.tsx 9ea64e07e8b032dc10c0505ef85b9dcd6edcebe67608f336f8c56c10c48e6fbc
// input: apps/web/app/(main)/admin/social-insurance/page.tsx 9b5ba8b6a33d3760bdb29b46e8eb0327fcd9b57bd3cdf86b0b71afe003f37094
// input: apps/web/app/(main)/admin/statistics/page.tsx bd7897032bbc9cd86f680e55be861dc46229d9657893e38b521f86543d1ab1d6
// input: apps/web/app/(main)/admin/system/login-logs/page.tsx 76ac66fb1b5747aa76a99a82e0fbd49169d5f7bc6e9490a6f59e49f4414476c0
// input: apps/web/app/(main)/admin/system/monitor/page.tsx 06643bd00d05c664653dbbf1f909356f4332820dc997d07978366b14b7dc4aa7
// input: apps/web/app/(main)/admin/system/operation-logs/page.tsx 56db3cdca447dabbb457788bea4432480d119421efa5c7409969ad28b7b26920
// input: apps/web/app/(main)/admin/system/tasks/log/page.tsx fe50aa64c0c6b8063cffb9191be1f514e17aee98693fff3b5a71e9cdd74a1a9d
// input: apps/web/app/(main)/admin/system/tasks/page.tsx 675296dffea8a29e772e77b5c9be65c57b252dfd9cb523732d77228dd2723957
// input: apps/web/app/(main)/admin/tags/page.tsx 660207305d747ddb8b05b6ec23082b8f860a77b540dee51028092f4bbdb9135d
// input: apps/web/app/(main)/admin/task-developer/page.tsx df84cad53b1980e448c1c6353868c8964cb9f5dbd6742b58ea52755c4b788e4b
// input: apps/web/app/(main)/admin/tax/page.tsx 48d268ae88107529f7031fe68e204247358696b8f145f3800479301f90674f42
// input: apps/web/app/(main)/admin/theme/assets/page.tsx 6ab0944e16d01d70394f520b2bd04b7522a91f07c68e21645a2ee5a5d9a278ab
// input: apps/web/app/(main)/admin/theme/colors/page.tsx ec35b35b0bd73d4f13b59a6e4c45d4ccbc35d7efd2e09fef831db8385015200c
// input: apps/web/app/(main)/admin/theme/create/page.tsx 353317d1045ac3ca58e44011a85748cf820f2be5cc8278205d3e78f0f3708a46
// input: apps/web/app/(main)/admin/theme/dark-mode/page.tsx dc6c3e6bd8c319055e565d4ef062c6d31f0272ee21e6c616630936c8e1699518
// input: apps/web/app/(main)/admin/theme/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/theme/export/page.tsx 71de9f60c59cd1d935659b3f69a97f9e66ab868eb3cdff6d81986564d9fa13c8
// input: apps/web/app/(main)/admin/theme/fonts/page.tsx 3a0d468b512da102b38067713deed6ba1b0cd05667a20584b8def1c912860a0f
// input: apps/web/app/(main)/admin/theme/page.tsx 07f8c6dfca9b5f45a96f67df76becb9eb8738dcb4dab89c155e736764846d847
// input: apps/web/app/(main)/admin/theme/presets/page.tsx 27977c82ed218ddbd69f7dc6ff30704cbc884ad609818722f3883dde371184a7
// input: apps/web/app/(main)/admin/ticket-reply/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/ticket/page.tsx 062f2b4f0eed4d31a9b54c97f1d5868631ac2ce2847036367f59fcb690db6307
// input: apps/web/app/(main)/admin/tool/gen/page.tsx 98225fdd5b3f78574f0e2c8ad591ecb53a8b81e2944f24cf9c2387213dc8462b
// input: apps/web/app/(main)/admin/topup-config/page.tsx 9f48a2f4f7699c28f25cd6167a757048ce9d9208e2d8f44622850b450bcf2ff0
// input: apps/web/app/(main)/admin/unauthorized/page.tsx f3ac4b2c26473c8d52280154faa18519a1aad415dec615da0cdb9df89030574e
// input: apps/web/app/(main)/admin/user-agent-assets/page.tsx 0fe240be5fe71548b44d42baa8a3b906430b49b1005137faf0845012660e4e41
// input: apps/web/app/(main)/admin/user-agent-audio/page.tsx 57a7088072a534a780ae22a0f4ce9ba9cccdc99aba38176802cf876cbace184e
// input: apps/web/app/(main)/admin/user-agent-context/page.tsx feab0b613dadd5e5af48aa1524271b4d47d4beddbf3f1ee512ea2bba7eb32e2e
// input: apps/web/app/(main)/admin/user-agent-image/page.tsx d402f6c2f05c65e365b027f3bdff8ae0b2acad4e85bc43d7f3f7df1039a248db
// input: apps/web/app/(main)/admin/user-margin/page.tsx 7653bf0208c70e157a9242473c2dedb8c2989fbd18cc6bb6d1e3551ac6b45f92
// input: apps/web/app/(main)/admin/user-stat/page.tsx 5ea50110e0e54749309149ea37eb8ff315e57a4cdd64f2e839e02a7fe6f53acc
// input: apps/web/app/(main)/admin/users/page.tsx 27bf34cf9404040bec3ee23e6572008784b8dc8c8ab97be52ad62cf1cb8931ec
// input: apps/web/app/(main)/admin/video-logs/page.tsx 54abe67fb6c048cc1dcab603de1c3ab2c73768cff17aab0938c7340a5e8000d5
// input: apps/web/app/(main)/admin/vip-enterprise-leads/page.tsx df22cc3e419bd9bbed9850fb545c46e1d5e336b3317035bc250063fb3a3c1070
// input: apps/web/app/(main)/admin/vip-funnel/page.tsx 762f09a0f1fd01cd4518170d8beb6fce41746dfce91bcebc1d5d1f620b79528a
// input: apps/web/app/(main)/admin/visit-tracking/page.tsx c4363b714e43ee330ec92b10d45035ccaede7dc3411709caba00260d8fcb24d5
// input: apps/web/app/(main)/admin/visit-trend/page.tsx f8541adb7d1dd16ae7ab2b241c3b5f4d34f3f53b0e6bf6510c51f7f62282c9d8
// input: apps/web/app/(main)/admin/wallet/page.tsx f2e44a95620fceff35e8fe33efc2eb35100643cc551785df4d79414ce0a52227
// input: apps/web/app/(main)/admin/wechat-hub/page.tsx 83b71c39acc048a06165b74a7735c5ac2e50047fea4252db12d2e7634955cffd
// input: apps/web/app/(main)/admin/withdrawal/page.tsx 54b446098e527279ae79633418b32c5d18d2009bedd6ce079b25b94c12770ca6
// input: apps/web/app/(main)/admin/workflows/page.tsx e834b42c414301362c74f85924bc35a14dd00e286e16e97c5098472615a4436c
// input: apps/web/app/(main)/admin/zhs-activity/page.tsx 1da0a4907f6d7fe80b287f5b27c6cb3b40c0e462482732e551779f909323b0cb
// input: apps/web/app/(main)/admin/zhs-agent/page.tsx c55dca1e49ca8db482bdbb8ad919381630f7d7fe3993457365cb32c32a25dc75
// input: apps/web/app/(main)/admin/zhs-user/page.tsx 19ca988efab982361fd83ecc543221cc2758fd77fd76c1b00dacd0ba65effcf1
// input: apps/web/app/(main)/admin/zhs/page.tsx 29b6e90ffd96cac1acdc1a20a7d30aa46f1066bbc44dc4e52de6a59b693a57fb
// input: apps/web/app/(main)/agent-canvas/page.tsx 1b33f7ec304881b404c28d68d8c69b41e41d60d3866828ff2c9c2fbe7decb232
// input: apps/web/app/(main)/agent-kanban/page.tsx 407708aa64c2e3312a29b075597f5186a32517d3c250659b2a5c20e08839af12
// input: apps/web/app/(main)/agent-plan/page.tsx b9bfb43736fa7955ec0aef8ff68c5bf1122fd3eedbe520f3e5adac1361974473
// input: apps/web/app/(main)/agent-plan/progress/page.tsx ef0f72869c5cc930b655d490cc9ede38f6f5648881f802850933a17cd9b593d1
// input: apps/web/app/(main)/agent-runtime/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/agent-step-recorder/page.tsx ba1bfa14b13342dd6a456103117783fa18483c93a4fed04fdad4510391200630
// input: apps/web/app/(main)/agent-teams/page.tsx e046b6863da0b5210edf2e4c8cf253e0c3f6896359f03290273eb1e0176a42b7
// input: apps/web/app/(main)/agent-timeline/page.tsx 6a049faf18304ae71eb69953188f5cd49acefd74f787a0b95a833edc8c59cef1
// input: apps/web/app/(main)/agent-workbench/page.tsx 99e41969f144952065ea4cebffa1ffe6f28cb7be0a4b26f10c7a04abab99bbb0
// input: apps/web/app/(main)/agents/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/agents/categories/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/agents/categories/page.tsx da1b1feaf93840a40018c89b6dcd1583993cafe774c101ef098dcdc84f174b4e
// input: apps/web/app/(main)/agents/create/page.tsx d7a8a6fd62ae5b3ed2bf7addb321c19a6148269430d056c9d8b9f8ed3ab2ac82
// input: apps/web/app/(main)/agents/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/agents/featured/page.tsx dd13738e86bc295c50dab332e2f89e6bde9a23c1e33a665691542bc6a360302b
// input: apps/web/app/(main)/agents/my/page.tsx fc19e5327fc4473c0c3d0bcbf42b9ef46b0e66c30af1b4fb05f442c8eb8ebd83
// input: apps/web/app/(main)/agents/page.tsx 5dc6f48313167a0c909132092ba06c24f9153bf4e1b0e3f1701c9304a00d3209
// input: apps/web/app/(main)/agents/stats/page.tsx e66373860081b94b70dcdea83b1f13394a181f5000ef22265a50efa01593bfd3
// input: apps/web/app/(main)/agreement/[type]/page.tsx 29a3ab633da2d39704e3ffb8ed3108361bbc1dd3c79ee654c6619e23ca0bb01e
// input: apps/web/app/(main)/agreement/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/ai-career/page.tsx 4b82424b9c16a009c6f36f2856907c28c0c385d83201fb146afe5ecfe6fb8162
// input: apps/web/app/(main)/ai-generation/page.tsx 31300a6a58861312b20147157d4587232e851fc9a63c3954e468b2820e4bd4cc
// input: apps/web/app/(main)/ai-generation/video-tasks/page.tsx 6fccff3374096680b95eec773e58ea4e6d1a2d0195c52c117695b8be854eb6d9
// input: apps/web/app/(main)/ai-news/page.tsx 7506bcb7bc5f73f7c0d51b3401b7d5b54ae7beb63cb20931a9fd54bf82f73b4d
// input: apps/web/app/(main)/ai-skills/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/ai-skills/page.tsx f55dd88d28e80238f8f8aec266bb0d2622c3400549f48988a69d61f591fa295c
// input: apps/web/app/(main)/ai-world/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/ai-world/create/page.tsx da886a16f246f61e4495f50494af206a98c2bfb7ad39cae01e5ba44c0b94ebd8
// input: apps/web/app/(main)/ai-world/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/ai-world/favorites/page.tsx 61958ceb3abbae4641bc785729da82179efad94b9b3838d82ae2fa4af5101e54
// input: apps/web/app/(main)/ai-world/history/page.tsx 0fa387c652411bb3c8b8b3ae03be71a5a2caaa66f64fb7ef904e9285bff18003
// input: apps/web/app/(main)/ai-world/page.tsx 034ae4047af6f444b0ac0b46a9b3c9e70d4921494040a5b91a24ef720d149000
// input: apps/web/app/(main)/ai-world/share/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/all/page.tsx 21b3045e265b8c0a189e521cf3dfdf3804ed3aadfa1434da4ab1067c2e04b76f
// input: apps/web/app/(main)/announcements/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/announcements/page.tsx 7ffb0243534e39873b1c63bfd524a9a78ac0a0ae52cf5df92b8f3fcbf9d4a28d
// input: apps/web/app/(main)/api-test/page.tsx 48eb1c7e147c9a1218a3322da315f62db40af1ef8c1cd78768e9e0ea78e6569b
// input: apps/web/app/(main)/app-permissions/page.tsx 2c545a93b76c0a231440ba9d43ac6df057141d2d5a65d84d24fda2960df77915
// input: apps/web/app/(main)/app-square/authors/[userId]/page.tsx 72b0194f337be5c3c41fa5b40737bcb37273ab190a1deaec154bda3cd81d52e0
// input: apps/web/app/(main)/app-square/page.tsx 5ab2cc028c4842615308f0101c56e6527982a335ecbaabe94b8653e90d0b9ce0
// input: apps/web/app/(main)/apps/[appId]/[[...pagePath]]/page.tsx 51e6441077a94791443a15ce0ee99a55d93473eb09ba98b3863723e63709cc68
// input: apps/web/app/(main)/apps/[appId]/data/[collectionKey]/page.tsx 8da8c36e7c203f3f26b22c62ebaa55a0655cc13a84171a63400ded466c3ffc08
// input: apps/web/app/(main)/apps/[appId]/settings/page.tsx 2ea874370d8dfd3dd39488b7c12498176184a924d660e39ff6c2fa8aeb3a18d8
// input: apps/web/app/(main)/apps/page.tsx c0d87df9773b722e6bc6616cd418f79d79b28f50dd66d59d9caad0d67de6f8e7
// input: apps/web/app/(main)/article/page.tsx 3be8cc21f72dd604fb3eb6600b920077394f24997281f4444f6ea429ac8dd74d
// input: apps/web/app/(main)/articles/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/articles/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/articles/hot/page.tsx c1723520b30be317ae8162592da6b0a47529c1dedb368f08c8fd38740c6e3386
// input: apps/web/app/(main)/articles/page.tsx 1a337270ada1b67a2445f2b4d2c3e053db75d4daf06962744f9b60616d77607d
// input: apps/web/app/(main)/artifacts/page.tsx 4c46e346d1244aef54ab5c90fbd97bb05af9ac9cf9854488b3656ba0d1460a39
// input: apps/web/app/(main)/ask/page.tsx 78a7b752303eaca2fbdc8d28229eb7f3def29c9cf10b8c15119d06d5d05301d2
// input: apps/web/app/(main)/asks/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/asks/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/asks/edit/page.tsx 469067a4b3b4f125cbf3f3e6b72f6ebb3a725820ff9c19ab3c9ecdc2598a3552
// input: apps/web/app/(main)/asks/page.tsx 49cb2a46c07601b41c56060e6e8f1666391b9cb72fa63abededa096d341d01e7
// input: apps/web/app/(main)/assets/page.tsx c087911b9f18b040448fe29b242dfdf6848d8d80fb63bf27054b0bbf403623a3
// input: apps/web/app/(main)/automations/page.tsx b1ba158edf73b59fd92dfa3e60b0e89d2af61493827a6fed44a2f55fdd0906c6
// input: apps/web/app/(main)/available-channels/page.tsx d0f2f3006c18ddbf8bf97b97786b224e4c3135e7f33d9642a33df88d92c92eae
// input: apps/web/app/(main)/bi-dashboard/page.tsx 913fccf4d662b7092be3638296cf23b6bd6e0cd9d8a98b6ffbb806c636afc37d
// input: apps/web/app/(main)/blog/[slug]/page.tsx 007b5b726409b647f54565336c04a83314dfa875417ba3e6af5db27622ce60d7
// input: apps/web/app/(main)/blog/page.tsx 825bb9f63ed44580b9e8c99ea906d4a18e076cce74bafbc089bf1c26167dbe2f
// input: apps/web/app/(main)/boot-status/page.tsx f96ed65b930a9ce34801c3b101b8adb9e592fb6a331e367fe0e59544d3700f66
// input: apps/web/app/(main)/business-card/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/business-card/favorites/page.tsx e23aa025f0075696bdb4f70684fe1ee25011bc5b4e7c5990aa95e2fd00cc4cbc
// input: apps/web/app/(main)/business-card/page.tsx 1f924daeb1424cbfa8b202f683b47b627e864ae0c6e31d626ee61690107f84ee
// input: apps/web/app/(main)/business-card/share/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/business-license/page.tsx 1a4f7845b654cc249743e996903d2baee2c8746ef3a371c1c8927e3377c7b688
// input: apps/web/app/(main)/capabilities/page.tsx 552dc2bdcbde10f12fdcd5314855deb0572235ca89a39153b3f118697b7929be
// input: apps/web/app/(main)/capability-apps/[id]/page.tsx a9b16b439a0d9227f3391b8c7929f6be4118d06f25a8930be5afaf8b58e5d841
// input: apps/web/app/(main)/capability-market/page.tsx 9e5d247587375c9ba8480f6324b75165958c53b965e6463b464a879f6a3573c3
// input: apps/web/app/(main)/carte/page.tsx 02ee452184df03eae7e5717e5ea8a64ad36ca17a6dde15b055ce282150673624
// input: apps/web/app/(main)/certificate/[id]/page.tsx 5dcc5b5105320a0545f6b5cee21fa59b7e585f99d35b43760a431322aff0dae0
// input: apps/web/app/(main)/certificate/download/page.tsx 384b1690d335cea8302c3265396fc48b064caf2b61fb1c95e4d7c55747951050
// input: apps/web/app/(main)/certificate/page.tsx 3e6b9961ae96c8315007d9aa35fe4dc023e4c8461ae154d3b864e09a57643c00
// input: apps/web/app/(main)/certificate/verify/page.tsx 3a76a90b9ea291c222719062f2de98362560918faa89652307bdfd6c153a67be
// input: apps/web/app/(main)/channel-status/page.tsx cd96a600eeba925827c9f73793fb4458e3585216ee01365efaf23e47378b5319
// input: apps/web/app/(main)/chat/favorites/page.tsx aef94db0f3d61cff04158290af1beeb3c20d53942b980566bee5d52aa4a45fb2
// input: apps/web/app/(main)/chat/history/page.tsx 3644d07b71ba79345c3ba369c03e49fb106292e654b5b150db51d728f65f5623
// input: apps/web/app/(main)/chat/page.tsx d4ba0fbca106a0682d772631b7b9394e2a079b04432a5c0d9921d684200645c3
// input: apps/web/app/(main)/chat/settings/page.tsx 1105731b52bff67fec4243d53bd8e465df6b262f99ed6b97d72bfd0371c76404
// input: apps/web/app/(main)/chat/share/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/chat/templates/page.tsx b55bd7afb9bc9ef0c45311148ae0760e150c0261d649b013d0c7a6d46138d653
// input: apps/web/app/(main)/chat/workbench/page.tsx 9b48b2e08f11da8c24b76650cd9c26cf77eeeb2f73edaef46416571b950019b1
// input: apps/web/app/(main)/checkin/page.tsx b65ecc5acf274afae202f73e96c67eb63c34a25a4d6c8cd3c0d26e227285379c
// input: apps/web/app/(main)/circles/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/circles/page.tsx f980ec0748d352acc3b396335c5a7cd102bfd95666ee47ba2263806b3640099a
// input: apps/web/app/(main)/circles/post/page.tsx 77f0904efa7ac0bf12abc54aa80044b8fb46a7a41b2cf1ca3f81d1615c9ade43
// input: apps/web/app/(main)/cloud-agent/page.tsx 5270af71c5aba1125d5b3f1ec0252811aea8ba7ce2770646f1e361b409d47583
// input: apps/web/app/(main)/cloud-run/page.tsx 65a87fb774dab7630d9048026d61d565ae26c592a6205c72d94902156bdea826
// input: apps/web/app/(main)/comments/page.tsx c8f3dec8316a8a3d9bf30dc042b699e96ca84ab15aab597e674523329829735f
// input: apps/web/app/(main)/commission/plan/page.tsx 7d4124e5a935bdb6fca3db3a1fa1f1353bdf547ccd9751b4546397efba3b7394
// input: apps/web/app/(main)/community/page.tsx 71b3eb016e968c2694c7e3863ec41acaf33eb551b6804997fb1af899f94c6e5c
// input: apps/web/app/(main)/company/capabilities/page.tsx e3c93f58c5d0c2c4306e0bd2e92f1d8880dc23e7f785dfe04219983732e37db3
// input: apps/web/app/(main)/company/departments/[dept]/page.tsx 626f5725fcddcc80a817e0f19650eb4d5a19f032ff4aceed4a2576bd4eaca41e
// input: apps/web/app/(main)/company/page.tsx 220b3b9b18996fa7b07c4745f3608edede4b0b9beeace1975bd5c0271b3e2924
// input: apps/web/app/(main)/compare/ihui-vs-autogen/page.tsx 2ed2b8d40fbcefdd5df421acb9c602055e081bc746f0c7d8a9b39fa3210c8a14
// input: apps/web/app/(main)/compare/ihui-vs-bolt-new/page.tsx 5a2cf52b9879f4d7cd281026144c3d1381e250d6d237b17c1916ef8599e6376f
// input: apps/web/app/(main)/compare/ihui-vs-claude-code/page.tsx 6a77cef99b69312e0a94e6266323ef0d7e678756fca62e9bb07d4a5f51547652
// input: apps/web/app/(main)/compare/ihui-vs-copilot-studio/page.tsx 42c549172d9005943ad344d93f4c33fc4530f1dfba132ed4f34546fc8970df5a
// input: apps/web/app/(main)/compare/ihui-vs-crewai/page.tsx 785aac1564ba0629864677c91c1a5fd9ae1e6e2b200b309ea02999bac4ffb1ae
// input: apps/web/app/(main)/compare/ihui-vs-cursor/page.tsx 73964ca648d6313910890bdcc43b6c778c116554ed73bfc8892269b571b15be2
// input: apps/web/app/(main)/compare/ihui-vs-deepseek-platform/page.tsx a311207629ad4855b502dce6d122e95a35a5087e228712aa086ba87534cba046
// input: apps/web/app/(main)/compare/ihui-vs-devin/page.tsx fc8abc48304f5b1b05f4fefc5de720bcc2d89373da4670f707647c5e3332bd33
// input: apps/web/app/(main)/compare/ihui-vs-dify/page.tsx d4b4e64bf470efe17aa82bc4d0f7c7f97c9bf86cadee3fb52969c0d9c20a8915
// input: apps/web/app/(main)/compare/ihui-vs-doubao/page.tsx 7b98f82e946657e17302d2ae9f5e0e9ad27f512036ea0e1cb54a6a3e19f2a0ba
// input: apps/web/app/(main)/compare/ihui-vs-ernie/page.tsx 856194773f5b021ac355fb7c4d62a63dc4f75a1938f187a04058d28aca9ed968
// input: apps/web/app/(main)/compare/ihui-vs-fastgpt/page.tsx da72821d4c7a64a28605448aae45c4105a49a36ccbc38b83922fd46a40c80386
// input: apps/web/app/(main)/compare/ihui-vs-flowise/page.tsx a52521e5f753e6916101a25dc878e0ed5d75de48d9a9b91ff6cf2beba2f35d59
// input: apps/web/app/(main)/compare/ihui-vs-github-copilot/page.tsx 10a02d04ecb75e15954e2672a8a916303a17c594dd5a6343dd75da8c826347ac
// input: apps/web/app/(main)/compare/ihui-vs-kimi-platform/page.tsx 91468d0d61b1fe90e2f4b4a3f81a6e8e386df99b2a932fe9d4d5e54e874213eb
// input: apps/web/app/(main)/compare/ihui-vs-langchain/page.tsx fcf5367e7e85c00b8758015bebd531e8e696af1ce6c127795939b5ad78a6ee74
// input: apps/web/app/(main)/compare/ihui-vs-llamaindex/page.tsx 7692066cf37d2166daa183a8b3154ff2e31f8cc60657d2b447e1acbbac69045c
// input: apps/web/app/(main)/compare/ihui-vs-lovable/page.tsx a31eb36e29c55f728a52b5201a060b0d970ca77205064a995499938b70dca71e
// input: apps/web/app/(main)/compare/ihui-vs-make/page.tsx 42646ef66d98a4c2929861b4b8e6c626b237c5d5a2a1676054eea79449f258f1
// input: apps/web/app/(main)/compare/ihui-vs-manus/page.tsx 2d8d6f104e9e3f563603d25913a2bf8039a215bf7f507ba3986e7c23e058eae8
// input: apps/web/app/(main)/compare/ihui-vs-minimax/page.tsx 9d5c43549e996b05129627844bbdadbeff35cf778520ea1f94ac0b9a1f2e9770
// input: apps/web/app/(main)/compare/ihui-vs-openai-agent/page.tsx 8447721a08163c219467987a67c64dde58de8c075557abe150d779e55e189bbd
// input: apps/web/app/(main)/compare/ihui-vs-qwen-platform/page.tsx fb82780d86f719ca10f18182b346e7df07c020d306ef3b2c66e0ed79f210f836
// input: apps/web/app/(main)/compare/ihui-vs-relevance-ai/page.tsx a26167d4318fdf08c243388440f88d3f41f9da8e91bf430954017f5015af23e9
// input: apps/web/app/(main)/compare/ihui-vs-replit-agent/page.tsx 6dc7b40869e80df099c923ec8053785c38805c60fe5208f2b2b0ae591587759d
// input: apps/web/app/(main)/compare/ihui-vs-spark/page.tsx 33cf814177fe7222cd7c19e1d8efed56c85e9ccc1c3d5a72754a35bfa04cbe1e
// input: apps/web/app/(main)/compare/ihui-vs-stack-ai/page.tsx 775d5116660b0161598cb8bfd42359ac2171a350f545af9b64099155641eb9fe
// input: apps/web/app/(main)/compare/ihui-vs-typebot/page.tsx 89a28bd6deac373e9b9c0af44fb42168f7355e1373b451b338d1f33c5f1a9fa6
// input: apps/web/app/(main)/compare/ihui-vs-v0-dev/page.tsx 85e033fc3160a72dcdb9f481209b87aa2d42968b1cd520abb2d02ddb815ca9ea
// input: apps/web/app/(main)/compare/ihui-vs-voiceflow/page.tsx 6e2949db904a9109f3a083edcce6f0e51b24a5c0f6d1f5b71f54dd64c49c6c61
// input: apps/web/app/(main)/compare/ihui-vs-windsurf/page.tsx 63556aa116d2859d3ef1ef2a0364f9e80cc4f6d62e52399658225df774dddeaa
// input: apps/web/app/(main)/compare/ihui-vs-wordware/page.tsx 4776e3bb2e0d5d26675faf188f8dd709ba3fa4dfcb8d76bc6088f192b4143c8b
// input: apps/web/app/(main)/compare/ihui-vs-zapier-ai/page.tsx 4e612a1f0ac7adfde8864621c6fcdd3e7b3d29e5fb1dad7ecb78a84bdca931c2
// input: apps/web/app/(main)/compare/ihui-vs-zhipu/page.tsx 04d4dbe135076cc416eddfaed23d59fa69eceb05de49b2dab504737c61493bc6
// input: apps/web/app/(main)/compare/page.tsx 6a19c2fe8002e153f425e570fa05ad18662fb4f98ec9d28de49f2d637637b43d
// input: apps/web/app/(main)/computer-use/page.tsx 3d223ac3a37b649f4e10c8769eed578b525079f75a87e9405a32cec600610167
// input: apps/web/app/(main)/connectors/page.tsx dd7e031cbc4e258dbf377077f0125d2e5f7b8a62e072d1d3f8af26b2fbe90e2d
// input: apps/web/app/(main)/contact/page.tsx 654811cb1544d08ae8f4a3d9e599127573c40773c83221dbd037a29e4ffe361a
// input: apps/web/app/(main)/context-compaction/page.tsx 330015f020d2f46c70515de23b59db9dd5148152d80734566d29b37edc3bc21c
// input: apps/web/app/(main)/context/compression/page.tsx ad5717c534c323dcb9c7155884e6892b7712a3bf9b8d6dbeae19257b30fc9f1b
// input: apps/web/app/(main)/context/mentions/page.tsx ec63be8ae1561050909ea534543a37f12f84f9bc40d1224e356ac0dc38665b85
// input: apps/web/app/(main)/context/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/context/visualization/page.tsx 5feaf627d3bfe2a840aaee70d4851cdec69b5978465d6f532ad497c42773d778
// input: apps/web/app/(main)/cost-dashboard/page.tsx 6bd06c9cb694f3eeff03c18c348148be51eb61085cf41ebf6f3210e17c318d9e
// input: apps/web/app/(main)/dashboard/page.tsx a56ca1217412745bd3553bdc4956304e1aec79abd556f3a3fc4e48eb4253aecc
// input: apps/web/app/(main)/deep-research/page.tsx 13286b35896f372c39c29bd4f83cf07ca352eac8389c3390066877d4ffc92571
// input: apps/web/app/(main)/design-system/page.tsx e2a38caae54802fe2145bc39ce0878275686ad755931024b87ba6f4dee417e97
// input: apps/web/app/(main)/design/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/developer/api-docs/page.tsx ba9f855ac2c8a90cec93e1ddb56ffe3174fca78bca040bc53866e056c82abe96
// input: apps/web/app/(main)/developer/billing/page.tsx eff226d13a766ea7e7b72674a9a12dc37398fc139f27402272504636b65b034c
// input: apps/web/app/(main)/developer/capabilities/page.tsx 408bb101025192ac59d591272fed30fefe5ae11f401e1abf500ae39deb432039
// input: apps/web/app/(main)/developer/conversations/page.tsx b9bfef201affa3c936c62205884b638e861472974e233df86c3a138d29f8c151
// input: apps/web/app/(main)/developer/enterprise/page.tsx 396f8fd87bf5621698a0b05c26c9990fbbfb7ed441d62e1f9a648fe43eed9659
// input: apps/web/app/(main)/developer/error-codes/page.tsx d9e553018d8c80277a9c78081d06fb82cb55f94dc86200919e5789bbf26131e8
// input: apps/web/app/(main)/developer/ide/page.tsx 42c29f8d9fd8d46fec00270e1d6fbc4a7b7d6343c38b32df070b640bcb9fbe1a
// input: apps/web/app/(main)/developer/keys/page.tsx 8bf0974f97e53ca84fc5573315e81d69eb29e34fa3d929409fd1c68f77a3b0c4
// input: apps/web/app/(main)/developer/limits/page.tsx 6366f232372f8e8f3ccd7ef36db7ab191d763643322073b3558cf9721df3ba4c
// input: apps/web/app/(main)/developer/logs/page.tsx caae0e9d00fa9d580313e07f318a95f5edb92c09a1bddee758c5c4f60822d639
// input: apps/web/app/(main)/developer/notifications/page.tsx ee69f3a3b744c248cbac82cc66af9e05c9e57444019c3d16fce4d8fabf03c8c0
// input: apps/web/app/(main)/developer/page.tsx f47c83d9984f4fc53b420df23799c705fb57b30bb004f42c02de6ef8eac6348b
// input: apps/web/app/(main)/developer/pricing/page.tsx 98ff5a53b9448a91c64ec733e291aea8f124e35458fba949d11d8ac943aa1b42
// input: apps/web/app/(main)/developer/relay/benefits/page.tsx bb891682ce223ec7e2e961b9935a9e47acaf06129fc2afc8af98329553f0fe4d
// input: apps/web/app/(main)/developer/relay/keys/page.tsx 811951aa82c80432b4a0205d95cd72d0c469396e906fbcbbb5fcf5a26e4d7b5c
// input: apps/web/app/(main)/developer/relay/page.tsx 918408875f8a0bd8171e295e8ef9de841a7172a74fa582c7f96386bc7b5cc721
// input: apps/web/app/(main)/developer/relay/subscriptions/page.tsx febb26fc8f7b94421da53d2d962a73445dc18ba03b7c589884cedecbb7fc305b
// input: apps/web/app/(main)/developer/relay/usage/page.tsx a3feba28b60c1e5f80ea4b6e58d752bb74a47eb06046967e10caee50d38b00dd
// input: apps/web/app/(main)/developer/sandbox/page.tsx 46108c82aeaa4bcefee136e779d587d36b5bd6efba0d249f62a4c8b7f3e87e7e
// input: apps/web/app/(main)/developer/settings/page.tsx a472e63ef9eb0a589dc70dbd3019c982a92dcf7e1f348266b6b5e8b2027bb17d
// input: apps/web/app/(main)/developer/subscription/page.tsx 4f0a1c0ecd24e3cb991b0444f9746ef5bff9676e77c5e3073d4c8b3109b68d55
// input: apps/web/app/(main)/developer/team/page.tsx 4285778e1b2f0bbc474fc83805e0070cf3507c19ebecf9ef6f0c15c5d2458d32
// input: apps/web/app/(main)/developer/versions/page.tsx fd40c4326308c0e84fcfdbe00061d8d6d796bd7639786f9dbbd059b7c686786b
// input: apps/web/app/(main)/developer/webhooks/page.tsx 123acc3fd90ade753d6852507e7f9dd674c03d8e30129451a26da7d152aff953
// input: apps/web/app/(main)/developers/page.tsx 910d713d01c9003a601923727cbb3524fe7f344276d7b4f61615d4f921873cca
// input: apps/web/app/(main)/distribution/commission/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/distribution/company/page.tsx ebec3621ab7e3a67b1b7a35736b43765ee63bd0a53ae3ac91c2bb3aa9959ab46
// input: apps/web/app/(main)/distribution/orders/page.tsx 86f6a5d101bbda890fc86e449127c38e69ef4d5cf272a5b451f4f311ac195f7a
// input: apps/web/app/(main)/distribution/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/distribution/referrer/page.tsx 727c6d3cc809cfa5c34f98358dca5c949dd7b93b74b15817328a3aeed136f810
// input: apps/web/app/(main)/distribution/team/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/distribution/team/page.tsx fbb319d27590085e851a96ca2dd3c492063720f933df7db9a9b93f582725badc
// input: apps/web/app/(main)/distribution/token/page.tsx 0efe10a0900eb25d326e90b2d1eb4861e86ffba81f8a1bf66e084738ec90a3f9
// input: apps/web/app/(main)/distribution/withdraw/page.tsx e0d2a95bbe53efe49574052317d3222b4836c53cca771d3944335f88dbc036a8
// input: apps/web/app/(main)/distribution/withdraw/records/page.tsx e11514b66f981b14e52be0d02cca3756dea19aed7904fbf733ab4cc41a1f773c
// input: apps/web/app/(main)/docs/[slug]/page.tsx d9e39fe33ef0fb967b1a6d248330be44f86ef1f4383ea8eeff3e6596d4f58284
// input: apps/web/app/(main)/docs/agent/page.tsx 152bf377b97a3a54e9aaa29001c78644a7a4258755df8714ddb881b32f3ce180
// input: apps/web/app/(main)/docs/api/page.tsx 77baedaa6ed5273b905bcf4769b1f7388fd6970ec8891d8412b1247a1f49becb
// input: apps/web/app/(main)/docs/manual/account/page.tsx d441bfc0be2d96e1b133d67cb0a83af085cfdadd618335971c33d57ffc5c08f2
// input: apps/web/app/(main)/docs/manual/agent/page.tsx 22212ed5da9a0ce68486df328852d35859675e34ad2505bd31d63508ba270256
// input: apps/web/app/(main)/docs/manual/ai-chat/page.tsx 05defaea6923f51cc6fbce8c8a3fa48731a9d08b32940b36f0bbda37378dc6a1
// input: apps/web/app/(main)/docs/manual/billing/page.tsx 40d936dd5e90683d42a58f25e632961004dbb376dc7a1f984514be0a0acb9c66
// input: apps/web/app/(main)/docs/manual/developer-access/page.tsx e2464eeede92821b5a3c903fe38b504f7f7ab1411d8eb37f448f318ace77f508
// input: apps/web/app/(main)/docs/manual/faq/page.tsx 4095aad3c2424c1e1bccc3aef67af420140c61aabcde368d64a4bb72ac7fb051
// input: apps/web/app/(main)/docs/manual/getting-started/page.tsx d2a4fbfeb44e2743c940b26aa175b76156311e8840969602bbbdedd2ec35a19f
// input: apps/web/app/(main)/docs/manual/knowledge-base/page.tsx 1dcb83a483836d525113b445784f04db67061736d3e5ecd7f55bd1567b0d50ca
// input: apps/web/app/(main)/docs/manual/page.tsx 1b2e13097f91f08fdbc16290d11017d2bdbaba55800dcbd4108a80ebd252042f
// input: apps/web/app/(main)/docs/mcp/page.tsx 9bab051578d822c8184429c5a8414f9f6d8818db3a33df69e5d6653ed2e21da3
// input: apps/web/app/(main)/docs/models/page.tsx d648e4492ae5b3979fbe1e104c9908d691cdd78255db3346fc5fd3f7317d8e18
// input: apps/web/app/(main)/docs/page.tsx 66c3f5715c821abcdbf017766337c5622766f7a6545373e5e07d41e3321ae0ba
// input: apps/web/app/(main)/docs/quickstart/page.tsx f0c573cc6106fc5af65feb403e17bf95422e5f59dee9226b0ff4658b86af0b24
// input: apps/web/app/(main)/docs/rag/page.tsx 8e51063f1438e6c0f321748050e081b302f106ffb77ef7cac1974b53b33c4ca2
// input: apps/web/app/(main)/docs/self-host/page.tsx 4082ab855e4bf3c7654a32c65b7eeb62cbcd9df5b7aa8739826ef119100e4c11
// input: apps/web/app/(main)/docs/team/page.tsx 8782c6b323f92a09c285d2f3aa1a75c7d2e5930b3ff090a009ebd73a44705771
// input: apps/web/app/(main)/docs/workflow/page.tsx 687fa814e152bf4855d5b039cea503fd8cf6498e13731022c58497544850cf64
// input: apps/web/app/(main)/domains/admin/page.tsx 7b1bb44e3373c70a0af0ed6511b7a26006b7d1f1ccb48d91083de1b7143c9759
// input: apps/web/app/(main)/domains/ai/page.tsx 1a06ad7c1c2aa734cc2adf9cbe2196dcf8e52e766328ce76b55c53892e4c2cd8
// input: apps/web/app/(main)/domains/content/page.tsx efbd99c6dbfe8f278154cf6446fc3d3b4af0eb9c7b26696c9c11c6f4c4710764
// input: apps/web/app/(main)/domains/developer/page.tsx c54ac86de6f14e9de0fe87ae721bf66e8913e660b5a357d49c28e188a46b2cf8
// input: apps/web/app/(main)/domains/edu/page.tsx e4dc00e90db6bdf25e3e74da9faf47244436b02936e9499d8c63198f1e50c43f
// input: apps/web/app/(main)/domains/hr/page.tsx 618d852d8b5644646f613ad15672acf34712744216b1bf647997af39a3691def
// input: apps/web/app/(main)/domains/personal/page.tsx 329a5d2bbc5fa9b6ec73b84cb77f6c673bf0e5273e92264fbb2c8c4a1a0988fb
// input: apps/web/app/(main)/domains/trade/page.tsx 34a500c6e9adeb689a646f367955676970d6efc31d7b658ac1f6dbfb94e73239
// input: apps/web/app/(main)/download/[platform]/page.tsx b1d6b8f9c4978093cf439a739467168935c9687d253330cbb3909b023fdca19c
// input: apps/web/app/(main)/download/page.tsx 59bc8557ed62a53fa3608ec75132263f58a438dd8c09e066e49f8a07bb726c04
// input: apps/web/app/(main)/drama/page.tsx a7cb6412d3560c6352d2e878cef72a8b7131461936b4232f65625e97b3d0c015
// input: apps/web/app/(main)/earnings/page.tsx 8328d738a7041d2a47ec0f0a4da4230fe55fb26b9a16073caa99c81ca6263cb4
// input: apps/web/app/(main)/ecosystem/connectors/[key]/page.tsx 649921ad90ae634ad73229afb80fd2e9f17130909500ab42f6e4478b3b8399d9
// input: apps/web/app/(main)/ecosystem/expert-packs/[slug]/page.tsx 098fab45a09bd2cf6ceecccf47cef0ed94dff9daa2efc87dc98ee3ec6ba51d7d
// input: apps/web/app/(main)/ecosystem/expert-packs/page.tsx b3874012bca5399c92bc75fb664ca004babb2448ab83f7853548e1aede67dec7
// input: apps/web/app/(main)/ecosystem/page.tsx 304843efa248b37a3b20428ca6babdca49ddb82aa8dbd38c81900ca92f28667b
// input: apps/web/app/(main)/edu-ai/aigc-tools/page.tsx e13b58ce08a5c1a1ba4fda4239dd614e59619464dc2172aaea510cae9ffc8848
// input: apps/web/app/(main)/edu-ai/certification/page.tsx 7eb0fbcd8942bdf9e810badc806e8b1d0eab4397b4846ef40bb6593b44638609
// input: apps/web/app/(main)/edu-ai/courses/page.tsx e61dd365da06475bca0154b672d06f64a0ae4aff8c1f7e4741a5c86bdd3011a9
// input: apps/web/app/(main)/edu-ai/map/page.tsx d3653ad01ef05bf3f1fcbfc6151afdba5c0e15bdaf1f3212883fd0e136cb9363
// input: apps/web/app/(main)/edu-ai/marking/page.tsx 51aff444a998c6cc3699538dc1ea874c58746e7c0fe0b136f9607b0999d0cabc
// input: apps/web/app/(main)/edu-ai/outbound/page.tsx 869f52f52ee5729303e34619cfcc5d83b30c1c9cfe1181d374b56ec427a60a21
// input: apps/web/app/(main)/edu-ai/page.tsx b9b0cda9b604916f23f82f1b13c0f5e8d93ba97624e5b111f7b0cf524aa47a2f
// input: apps/web/app/(main)/edu-ai/policy/page.tsx 98f7d026c5bfc9a0391174549be09c894958d2e65fe725773d058cfeb17d1546
// input: apps/web/app/(main)/edu-ai/tbox/page.tsx 06c3936a6bf8f1f950cd3d8626fcc034dadb7b996e27ba71df3835447193dde4
// input: apps/web/app/(main)/edu-ai/video-compose/page.tsx 289cef4cd5d9da06ebd348833de928a0000ae3aa63f5cfb301564d054c3c611e
// input: apps/web/app/(main)/edu-ai/voice/page.tsx 9f01a091ba59f166f982293c5335f9c2bf2de16685e2bd689bd06896f67a337f
// input: apps/web/app/(main)/edu-points/page.tsx 58367dacd59e05c2e1a40a9c57a95d693bbf3e5c695e047e3433ab53de5bab93
// input: apps/web/app/(main)/edu/attendance/page.tsx 641d6e7944597cf19f12e1971656f477fff45be919c42edc21cc48ad553f9d6e
// input: apps/web/app/(main)/edu/certificates/[id]/page.tsx 30c76c078af2e8d4b7be7c0b2bc032d8e6bef02caa9c6852d6bdd187dc173fcb
// input: apps/web/app/(main)/edu/certificates/page.tsx 3a7473e58a392315a9e559d65d8a516b4fec7a7a27aca4249ea907309a165554
// input: apps/web/app/(main)/edu/courses/[id]/learn/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/edu/courses/[id]/page.tsx 3e8b1025fc51b722335ad922830d0eb9363a75759bf9b11aafbf7cb5db4704be
// input: apps/web/app/(main)/edu/courses/page.tsx 85a8f858c53077a481e8a11de4c70ed968b6e717af84f4558d122cd2bb86ec9c
// input: apps/web/app/(main)/edu/dashboard/page.tsx 6d1f42d09f355f8d80178bf67742811937729451ab6e03616d95e5e72c5d9769
// input: apps/web/app/(main)/edu/edu-management/attendance/page.tsx ee249673237ea43b362e64ac999eea54c1e170455eb5433939a3fc06835a38ad
// input: apps/web/app/(main)/edu/edu-management/enrollment/page.tsx 93b00ff189417b95c89344805245a6ed236959a3ad9f6f3c2264bbdc8a2a06d3
// input: apps/web/app/(main)/edu/edu-management/finance/page.tsx 37fa5f3828e18ded1b2dd8a3a1a129bbcd97ad15bee9f6f03170e7b16997fa5b
// input: apps/web/app/(main)/edu/edu-management/grades/page.tsx 995cbff800387b67319592f4b6ef107859ff49a08f1e944bf8092c45c8d557c7
// input: apps/web/app/(main)/edu/edu-management/grades/trend/[studentId]/page.tsx bc6a04718ae14638d59ed11026b720cb0706d9b6b1009a08362b9486c21ff94a
// input: apps/web/app/(main)/edu/edu-management/history/page.tsx 85a747cbb1fbb3a6c2e0b5ecbcca7e7fc926c701c97375e357c51c9291dd91fd
// input: apps/web/app/(main)/edu/edu-management/homework/page.tsx 8a544efa39c6f7c569f8ebba0a92c54a670ad7c29bb295ef6c88698a9a29dfba
// input: apps/web/app/(main)/edu/edu-management/meal/page.tsx 41ecb717873b7698e42fe3880182900593767a26a74ac1017aad08681cc193d3
// input: apps/web/app/(main)/edu/edu-management/procurement/page.tsx 41e741db565702650780fbfbba34ee1b4e22e5fbe5cb12ad2971bb62137df4df
// input: apps/web/app/(main)/edu/edu-management/schedule/page.tsx 3d5f4c686bdc73fc5c6fda17cb02251beda64d8ee28734ae6cb90c0c6eb1d110
// input: apps/web/app/(main)/edu/edu-management/scheduling/page.tsx 5ee1d0f6e76fb0e6bd806814d02a02d914c30a18f754e2def172d3c39a856864
// input: apps/web/app/(main)/edu/edu-management/study-plan/page.tsx a694a3bcf917afe21dab9bf015fcc45374464695a31d9812080d144a00503899
// input: apps/web/app/(main)/edu/exam/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/edu/exam/[id]/result/page.tsx fd23d193dee43ff51841125e799a6c64265e22b0499200947c6404d12b2e2954
// input: apps/web/app/(main)/edu/exam/page.tsx 09377c43344d76b6109c8e5213db184a7c45497f4debb5942587197dd29ac9f2
// input: apps/web/app/(main)/edu/notes/page.tsx ffe277d7267e8230da767554ef6abebd4fd786fc811dd5c15cd52299b434d467
// input: apps/web/app/(main)/edu/page.tsx 5676e95679d2502f6cd77fd60b3b482af8b4cd19de696436b62fb18f3c71c222
// input: apps/web/app/(main)/edu/parent/bind/page.tsx 854548152cff10e8f792e20b08e54ddff37e88a352e7a7c2026982144a2bb0c5
// input: apps/web/app/(main)/edu/parent/children/[childId]/attendance/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/courses/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/grades/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/meals/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/study-plans/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/page.tsx e6564d8463064d05c9b5bbf9dd4b8935628bf67f4821056918bc8e1c32ddbb0f
// input: apps/web/app/(main)/edu/progress/page.tsx 394e40e8610515e8865c16bccdcfe3671d8495032d5a365f2a8105965e869732
// input: apps/web/app/(main)/edu/qa/page.tsx 272e3c36f4ee34226c7fe8649a8529555829fc3f6b1f6d43499901742b7a7ae3
// input: apps/web/app/(main)/edu/schedule/page.tsx e93b23e2eeab8fb09872f535cf56db9b2316737ec3bd4a4c69389b6e59e9a3e3
// input: apps/web/app/(main)/edu/shop/page.tsx 0c1087fca82ca18688442f6077a03f00c3e975ea1449117de32dd58dec4c2596
// input: apps/web/app/(main)/en/use-cases/ai-design/page.tsx ee9a755b291d34167d0c3ac7542ac4221c2d84de361c46a25c6aa4e31697f4ef
// input: apps/web/app/(main)/en/use-cases/ai-edu/page.tsx dfb73e44533ff6faeab8afba67d444d24633febb3bdaa3f2583ba90eaf6afdc3
// input: apps/web/app/(main)/en/use-cases/ai-marketing/page.tsx 64e693d58440baa55993244092816a1832aafb487f1218c127abf392c32e4dd3
// input: apps/web/app/(main)/en/use-cases/ai-research/page.tsx d2ab98a2d227fe0aa422fd9efc8bb3c3427116e910ce3bbdbeb3c2fd0d9cfaa4
// input: apps/web/app/(main)/en/use-cases/ai-translation/page.tsx 80139172de71e9d3a2e4affdaf178ef360e84c91e58f6c8ef8a09d1acf77a870
// input: apps/web/app/(main)/enterprise/inquiry/page.tsx ef93e43aaa2f0690b23ff61610ffad21a45dd78e364fdc609f51c67c15f91dfd
// input: apps/web/app/(main)/enterprise/page.tsx 762e591ed44e934af31884795da51764bdc56f32ede16ecdeecda1d3a654bcaa
// input: apps/web/app/(main)/exam/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/exam/[id]/result/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/exam/page.tsx 8e3f0b10fd7e7763ff0f33282ae140cd93d9024b53a27126cf053e7062cbb0f5
// input: apps/web/app/(main)/exam/wrong-questions/page.tsx dfbbece2c628b01ea5ef35b09851603cdff41f28a9e65357258baaf1c3c9fa74
// input: apps/web/app/(main)/faq/page.tsx 8f3e4890f6909e1f561e0aad8c79328e13e8a221e826c373f5c81787cab897ba
// input: apps/web/app/(main)/favorites/page.tsx 565250e2b2eb401703b0ec8e8eb307eccd216fdbede7554cc9fb46bfb7d38fc0
// input: apps/web/app/(main)/feature-center/agents/page.tsx a4778b194280d8bce00733e48aa5b13c336662facaf3e7e28242955b30c82e80
// input: apps/web/app/(main)/feature-center/apis/page.tsx 24981d0c39572a31a930fea01a8efa5d256affc290e175c7e8de37b7bb83f207
// input: apps/web/app/(main)/feature-center/documents/page.tsx 14475fbf451fe0d154711eaea6eb7493d0fe3beea02a57d9c6b56394e4132ea1
// input: apps/web/app/(main)/feature-center/models/page.tsx 453118c7abff06fabdb7dd6f58da8cbdce2be2de038972a433ba50f377ee160a
// input: apps/web/app/(main)/feature-center/page.tsx c704242f29acbbcb2f0e16cc4e90dbac5ee7b0e59295821bcec0ec303f1f2608
// input: apps/web/app/(main)/feature-center/sdks/page.tsx 7cfc6cf16c90fdc2655b0857573fd76fa7291a964a8ede5f3c37163a738bc483
// input: apps/web/app/(main)/feedback/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/feedback/page.tsx c026d042d05a466efcb4d4bbebffdc574492082a196ed732d694089119db07df
// input: apps/web/app/(main)/figma-import/page.tsx bf5b5760b7409a0dcfec1f103de67be07694d89ff13513a67480867b15e7315d
// input: apps/web/app/(main)/finance-ai/page.tsx 9e01fd3f0e91be129565c96dd567be090349b918238d5929cfdf4a07ecc0c9f0
// input: apps/web/app/(main)/following/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/forge/page.tsx fad5e85f1b3611ef380767ecf3f2f2d4a108b02c29850914909b97e0e7001acc
// input: apps/web/app/(main)/free-ai/page.tsx de2907f2cfaad64da303f1ecca412a2f86dfd7a5674192004a0c26490cc13ffa
// input: apps/web/app/(main)/fund-data/page.tsx 21300ecc0a3a5cadfd1d1b02533696ab0ea20a6abb14cade0b276dd39d3d8c71
// input: apps/web/app/(main)/groups/page.tsx e45c9487f368eb29b2cd6a078eb5df43c6d831a0b267a5df950f0c387d9f777f
// input: apps/web/app/(main)/help/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/help/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/home/page.tsx 04f64342404a869aad4a01b1f8435b94f76955656015921e5d68371a9ac0e9b6
// input: apps/web/app/(main)/hooks/page.tsx 941a8f9141ff61dbb9e06f386fdca2df8b05a4f57d16bd550605b5725bd1e48a
// input: apps/web/app/(main)/hr/my-attendance/page.tsx c8b353919f40eafb4bc7d25e2037c85733bb7ab68b6ad999fefc6c412d14e889
// input: apps/web/app/(main)/hr/my-expense/page.tsx 35431a24dd9f68ace62b282b1a44ee596c216606c6f60f1bd3e566873644e469
// input: apps/web/app/(main)/hr/my-leave/page.tsx 9c599b6375b26d048f95f4108ae39f145f986465e4197a50400f6e70233e34d6
// input: apps/web/app/(main)/hr/my-payroll/page.tsx cb79968ca6f941e1a85ff84d033ca0cbe8844f78ef5ebf044848b62a322009ed
// input: apps/web/app/(main)/hr/my-perf/page.tsx ca4be0a842cbcf58647be60697025d95f0d72f89b45594190c3abc520c2be869
// input: apps/web/app/(main)/hr/my-training/page.tsx cb5ac1cb0ea3cd78e6b3bc16a0620e0f088ec9c6ce4b4c8a8c8b05a5031c5dca
// input: apps/web/app/(main)/image-gen/favorites/page.tsx 9632ea019aee5fdef26622d1880773b710262e37c28cdc9ca5fdab6356ebe048
// input: apps/web/app/(main)/image-gen/gallery/page.tsx 1d9b95bd5e408b894ae5b46c3efa19c39ceb6093c78789b92c06cf7191f8ac0e
// input: apps/web/app/(main)/image-gen/history/page.tsx 430d4e8e398eb0f9bde7c8974001e2c18875e8118bbb784003039318a242dde3
// input: apps/web/app/(main)/image-gen/page.tsx b6990a7fcb53952a8af89b0fac356974029e7fb5a10822b94c58518e1e3290db
// input: apps/web/app/(main)/image-gen/templates/page.tsx 60a106a9c8b8cea534901c46f0d970c7eb90416a70043ed5d05ef15ce6814dea
// input: apps/web/app/(main)/invitations/page.tsx 9d17050e9d17b5b434f374b3883234c1bf3be3f046d3afd749638ce89d151343
// input: apps/web/app/(main)/invoices/page.tsx 308d4d880f67fd68329aacc33fdfad1a34d6c37fc67b75b69dd9669ccf1a54be
// input: apps/web/app/(main)/ja/use-cases/ai-design/page.tsx 4fb48c644d7e7d0c4dd103d40668d2f53bb861fb0b0f0d4d3b7887021e360404
// input: apps/web/app/(main)/ja/use-cases/ai-edu/page.tsx f5972bc16ff2f0a3978f6d8dfadcfb2007298d71e5bf527c7b603684a1f8b21f
// input: apps/web/app/(main)/ja/use-cases/ai-marketing/page.tsx 57868d43f15a31640812895de39d376c5f47c47a293fb81f697c58351e4844ea
// input: apps/web/app/(main)/ja/use-cases/ai-research/page.tsx 117f9cb1634af7929cfd01ef808c7efa324d662e3f17bf93a97b6f48f0d513fd
// input: apps/web/app/(main)/ja/use-cases/ai-translation/page.tsx f03c4e7e2782a2b8061ae7641bbb35477642d9987a45479966fa4c80f48008f3
// input: apps/web/app/(main)/knowledge-base/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-base/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-base/edit/page.tsx f88ede4d2a47b74b8dbbf5fd967db3608db93c46cbc62282030a4d0cba665ad4
// input: apps/web/app/(main)/knowledge-base/page.tsx 69b1d71f2a381bb977c65ab0091fbf0a63a3a9ffdb83bedf410d5106a9214329
// input: apps/web/app/(main)/knowledge-base/search/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/knowledge-cards/page.tsx 58d6650c1756225e154103a90ccbe4089d6fe4bfd085b7cdba65f2433f198c69
// input: apps/web/app/(main)/knowledge-graph/page.tsx 57b6290c1719b2a473027bbcd2129ffcb47a54d51bf24b58e523d578c7cec516
// input: apps/web/app/(main)/knowledge-planet/page.tsx df1f6d679da4e2ac65b411774a327fc40dc9b38378e8e2fbd558f9dd5990c65d
// input: apps/web/app/(main)/knowledge-rag/[id]/chunks/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-rag/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-rag/manage/page.tsx d0118a19506cd298c670992fd9df6c8a7f4e3ce3b80e9caaa72f408b196c4ef6
// input: apps/web/app/(main)/knowledge-rag/page.tsx 6a48d3102453746911e51e488d17e25f9b2cd336f54aea1abf8a528b05e348d4
// input: apps/web/app/(main)/knowledge/page.tsx 3d44d100a96503da1ecc0695783301fa573ca305b1b73880a6f69849bcb220da
// input: apps/web/app/(main)/ko/use-cases/ai-design/page.tsx ff4d046f9c151d2d28f550f14d3f4e093f8ad3f94dc43dc046f34189c2c0ad4c
// input: apps/web/app/(main)/ko/use-cases/ai-edu/page.tsx 5fae59f7fcbed35187b71717fe2097a4df986f767582073ed0dbc9d659b176b8
// input: apps/web/app/(main)/ko/use-cases/ai-marketing/page.tsx 01691947c725e705a3b0351e7b462c572102ce8eb4991aedd8fb8e2b4e4654a7
// input: apps/web/app/(main)/ko/use-cases/ai-research/page.tsx eb42800b8afd9440d2242aeaba31956cd543afca02260f1e837840fd43ef8794
// input: apps/web/app/(main)/ko/use-cases/ai-translation/page.tsx a82b54535577de04003533435641797db690aa6e0c1edf2be2aa1d6026c28a3e
// input: apps/web/app/(main)/learn/[id]/homework/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/[id]/rate/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/buyconfirm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/learn/map/page.tsx fe98fa53f48573d7719e5e362125c0d992a06f7bcfa3526642012710ecd249f9
// input: apps/web/app/(main)/learn/page.tsx 0b6a72984513ca3f89ba10cd3c4a0ab90074bd2dacfdb8ab2cfe08a9b7bab133
// input: apps/web/app/(main)/learn/payment/confirm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/learn/review/page.tsx d33b3d8d02295c3d8356d4903d499af27bd153d1c704655563915e7f709259be
// input: apps/web/app/(main)/learn/topic/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/topic/page.tsx 8ba0c8fc09a91d43ad513981391e16f489d1e1ed9f3002269d8d427c2d46bb94
// input: apps/web/app/(main)/lecturers/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/lecturers/page.tsx bb486eb13eb64c7e0fe47b0edb5e126b791234ef5d2528a812936d27f1f0b50f
// input: apps/web/app/(main)/legal/service-specific-terms/page.tsx 32c70ee8c0eb93916118c1cb67050a766c32f0ae86b703afb2ebaf2a5c51e187
// input: apps/web/app/(main)/legal/supported-regions/page.tsx 69e4af9dda1fb56fa42e007caac458a15fd3d5390560f332b12377cb4769303d
// input: apps/web/app/(main)/legal/terms/page.tsx b4536b1cdb949410cdbb8601c615bb979693f50b7c6eb60b275001dadc35cc3a
// input: apps/web/app/(main)/legal/usage-policy/page.tsx 5ee054547344e87d802681d3e6703ae483712e0bc179e734d7383e66aa13f6b4
// input: apps/web/app/(main)/letters/page.tsx 2fe96a30d58e107f42b88a4322ba3632f4ebf796b37a44162aa4d7775b2d53d5
// input: apps/web/app/(main)/live/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/live/[id]/play/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/live/host/page.tsx b25f85251337ef05c42bbf99474b3b9f5d5cfc3f070012b75a42c14acb79d62d
// input: apps/web/app/(main)/live/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/master/agents/page.tsx 5c7d7e0b01b02cd8f31c0c5994c116f2ec57bcf4750e3cc5b59fbc1087494de5
// input: apps/web/app/(main)/master/approvals/page.tsx a6b528253e38766741e0e7f845b9c9222a865721c6ae422eb4ecd9d42158aba0
// input: apps/web/app/(main)/master/page.tsx 5208f5843e622cfa445f48ffec91f5c3c3743e6c0816d7a1562d65d3d93b4ad4
// input: apps/web/app/(main)/master/tasks/page.tsx 7b97e270addcc60d96d320c46575a3f1f2899e3bddab57a07a157f181445bc49
// input: apps/web/app/(main)/mcp-projects/page.tsx b1fe1e3eaa1bae52977cddcfc6a624ddb21cd2e0234c283bf05b7185df5e1451
// input: apps/web/app/(main)/mcp-store/page.tsx 9eef5040f103a881b79a3ef546bcc1418cd6e88d90f8a836ac9ecc0134d485a6
// input: apps/web/app/(main)/media-tasks/page.tsx d2062527d7a7fa8d76013d0a83258b7a53628a3cd7fa7cb2d19d13d29f773456
// input: apps/web/app/(main)/member/addresses/page.tsx 9491feef5f9569e598854b20172b4ca2e301609c84bca6424b5bcf26dc507bf6
// input: apps/web/app/(main)/member/benefits/page.tsx af4e9cd931b63fdf956dbaf9bc9fcb7b257f68ac548f993df6af64ef76183d4a
// input: apps/web/app/(main)/member/coupons/page.tsx 3a91f3628211c4de5cdea0bfba10d255d95347024f03a3fd2029d7c83b46463a
// input: apps/web/app/(main)/member/dashboard/page.tsx 23c90c18230bc6d287e7af274004adaa0612dd3c33633aba298cb71e305ef496
// input: apps/web/app/(main)/member/exam/record/page.tsx 79b1348f7714145a36b735817ea790ccbe35300eab133c35cddf46fde5372a44
// input: apps/web/app/(main)/member/exam/sign-up/page.tsx d543cdfe6c123af15ad68a56548d316e694c4d9cd49cecafe1c896ea5dec50a9
// input: apps/web/app/(main)/member/favorites/page.tsx 7b6f01703c80615a15188f76e5ff9c1ac00bd13e30f25414d645cd83f1d71791
// input: apps/web/app/(main)/member/feedback/page.tsx bb4c93f203ad36e60bbf90dca0ba63a557e4f8d25a73f6e6125d843655638af4
// input: apps/web/app/(main)/member/help/page.tsx 00bb78b4362b80e73e48e01e58f5d465cba4fbd80fe7a816eceb67a6f4741f3e
// input: apps/web/app/(main)/member/history/page.tsx ab2065350d5aaad0a661d4d8b26992b1d405b562125aa9d6d057b6953b84dcd3
// input: apps/web/app/(main)/member/page.tsx 2ec34f6d459cd8edd9922fe77f8e3564dc33c57e44abc0508bdc5a724afa498e
// input: apps/web/app/(main)/member/settings/page.tsx 76f301751744d6611d2bb68178589fa33e88ce325c7cc8c39c62821bbc339562
// input: apps/web/app/(main)/members/page.tsx dd7ecafa52a4019314119737672cb22433af4d39ef93ffb8df5501f01d541e4c
// input: apps/web/app/(main)/memory-manager/page.tsx 081ccc452a881a8cb1acdad7afb5de537068542852843998f47228196d3ee606
// input: apps/web/app/(main)/memory/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/memory/new/page.tsx 8d6ff08ceb8ca5f4cabcc8cba81d49edf645f0acff2e9185908f6f8d76dab9b4
// input: apps/web/app/(main)/memory/page.tsx a43ddc291fa31cbbdfa7d4ae884f10710552593c0b149a01af726d50c9d6e974
// input: apps/web/app/(main)/memory/scope/[scope]/page.tsx d3cf5def475b03c0fd96f57fa00a6557e248e9439786c0875dad1c82b69d41fa
// input: apps/web/app/(main)/messages/[type]/page.tsx 749b9152f64d21ebf7c802ace8b671b09134fe44726fc2185d6e5825369c25e2
// input: apps/web/app/(main)/messages/page.tsx 99330cdb8f783573854dc167c8b6e8f9c2b730cebc14844b3c49e988f9998f1b
// input: apps/web/app/(main)/mobile-dashboard/page.tsx f842ccb24512e07fcec014c94c08af18d0eeb34b699579956b0202688479c55d
// input: apps/web/app/(main)/models-pricing/page.tsx 7bfedb93e3f97f73026fb23da0e4eac53fed9c6d1065c1bf2c70c5adcd7101d4
// input: apps/web/app/(main)/models/api-docs/page.tsx e56bd4f3556a410e724bd7c542b01a023a3e58d322e1599c66bcff8ee9e37306
// input: apps/web/app/(main)/models/billing/page.tsx 7b74d5058384a78b8ec83f7e9a17f2dd6cbcbafc6cf2045108960f994f002822
// input: apps/web/app/(main)/models/channels/page.tsx 594ff458d743e9332b9b904df359a6edae2ca93c0b9b46f57432bc11d1e2272f
// input: apps/web/app/(main)/models/chats/page.tsx de786d280dd451550271208b88d74f9a255bb25c3fbe3306f3a1cf10f353eb65
// input: apps/web/app/(main)/models/contact/page.tsx be244f559b0218924f06c2df9b42d0a5006be06fbbd40107b8e49f295e6fb82a
// input: apps/web/app/(main)/models/eval/page.tsx 9d2adeddda4ace50e37a726bad6b9a3de48a602350f8e508092816516b3db21e
// input: apps/web/app/(main)/models/groups/page.tsx fa211f584ee0e23512de960fea037f6fcadb325d2fcfcdc5f4f1d5a2f25c95c8
// input: apps/web/app/(main)/models/keys/page.tsx 917dd0aec742ccc505a9908963d96288f36f88d0712b96fab4d8dc3b2b2460ee
// input: apps/web/app/(main)/models/logs/page.tsx be232f4a17c36e111a6b9f73d5ac63149b17c748c4761c670b36529465e22fdb
// input: apps/web/app/(main)/models/openclaw/page.tsx 99a5ccf19c23976d5a654d107477c2af42d44741eae58d7b2bb07554eb62dc1e
// input: apps/web/app/(main)/models/overview/page.tsx bdcb83f7c306fc03e866d1cd639c03b9552a7f432fe18ae051bc898853272dcb
// input: apps/web/app/(main)/models/page.tsx 93b1f5f4d2aac5da5a5e7f5d501da81b14d2a57e6573939c489d2585301a44e2
// input: apps/web/app/(main)/models/prompts/page.tsx 79454d7c11dece7e4f0e5ad762befe72cbd246e724c79e7dbe0622aa39782fa8
// input: apps/web/app/(main)/models/redeem/page.tsx d339389b318fa627884aba8aaae8492d684ea2a2c955b591855ac8cf801afac0
// input: apps/web/app/(main)/models/referral/page.tsx 6b4c4c772ae59ca2e185d676192f222b9490b86cec930eea8426feb345164d22
// input: apps/web/app/(main)/models/skills/page.tsx 69240fb4085a48ca38a6328b57febf4e978000dfe0cdc4c40eaffbd97fae59d3
// input: apps/web/app/(main)/models/trajectory/page.tsx 7f3e0554b5850260d1ea3daf6c6d0e30775b6e842ea7c52a4c6bba6cfe273585
// input: apps/web/app/(main)/models/usage/page.tsx 4b4ab873dcd88c9020cda66837de276ffd2911afb84cb950fea00083312213ba
// input: apps/web/app/(main)/models/users/page.tsx 8f9f36d122d4cbdd6dc4e4873f8414fd793cd4bdca7d7c2cf25d6a5113df3ef6
// input: apps/web/app/(main)/news/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/news/category/[id]/page.tsx 9a4a74a52e0389d02f9c16d560907b2ba26abd2591906028fe504fbad9b58ccd
// input: apps/web/app/(main)/news/page.tsx dd5c43bc1af6af91f52295bdd04f7931b7693ee9275b3c5235959cbbe4b98664
// input: apps/web/app/(main)/newsletter/page.tsx cdba2b84b0d8d5fb0819ab75d90ff7f6483e66c9e333899f77dea5a129224d67
// input: apps/web/app/(main)/notifications/page.tsx 234af97b33a3e9076c7df611e78b9263abd68aeb0d7c1d1559b450cefbaf8c9f
// input: apps/web/app/(main)/oauth/authorize/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/oauth/my-authorized/page.tsx 1025628e21432359f39f55b1b89f1d0f3bc4e40bcec4f209d4158c3e8f9fe9cd
// input: apps/web/app/(main)/oauth/platform/page.tsx f1ff3893aa1375fdbdf59a344ba4efe0f900ca57099eac3c0aa2c4d069da6458
// input: apps/web/app/(main)/onboarding/page.tsx 9440f1e60e34a173b89514c39054eb58e063c3174cea4b4ccf6290be31bfc3bc
// input: apps/web/app/(main)/openclaw/page.tsx 2c7b20e43f64209e364976a0a3428e5f9a620d444c1fc2c56022c416fcb2b701
// input: apps/web/app/(main)/orchestration/page.tsx 94bc057c6dd0415507dcc74c5fe426340d74bd6024e490e77b5d872d56e0e6b6
// input: apps/web/app/(main)/orders/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/orders/page.tsx 5312935e2bfd4757a1d9f4b45b5d0c08d91fbb3b304abec28eb61087c6cc3c1d
// input: apps/web/app/(main)/p/[artifactId]/page.tsx 021b94ee2d5632e61ce741feca948adad2f18ddad92122486943e1200b128471
// input: apps/web/app/(main)/patrol/page.tsx d69b567b476df9b816539c58007dbde7b0900d528b441fb6bfc77bd8fc3acb05
// input: apps/web/app/(main)/payment/checkout/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/payment/page.tsx 0f00bc8b62a4e5a98fa49bd5fa5b2481b283a000836e881786b1f038db8a1127
// input: apps/web/app/(main)/personas/page.tsx 0887b1208e43c64822775609d5ca4ea78fe9bf3fd5e7d21ea1f7fc55178cc729
// input: apps/web/app/(main)/plan/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/plan/new/page.tsx 20aa3cbe0057d10e45e1cfcc45baaf6ba28c215b26d11cf7f48c9e62ffe55567
// input: apps/web/app/(main)/plan/page.tsx 52d202d5d16c5ce29667e0c511725cb19f8af451a77bbc9b1e3a617335f67dea
// input: apps/web/app/(main)/play-beta/page.tsx 782878ccc647def051105b9ac08b7fc6a2c19607d43115ab7b792c0df2c9fddf
// input: apps/web/app/(main)/playground/page.tsx 8d6d70f445a38e2e17b780a63a6cc354a3aed719a3222ee744a6c1c92f40dc4d
// input: apps/web/app/(main)/plaza/[id]/page.tsx c915778c9d6147d55911c436bb54269f1ca42cb4d2c9503b6795c7f36d72f283
// input: apps/web/app/(main)/plaza/new/page.tsx fe421778b9c3a46d20cee6b37209cb7161f8e7ce9bfe8f39222a66a640be3da6
// input: apps/web/app/(main)/plaza/page.tsx 4f6f9ad40fbd773fffeb99a5239f9182e79764eb6b1589bca05b414c3ef720f8
// input: apps/web/app/(main)/plugins/page.tsx 1de6ca031daffd2bfde425112f17ef3cc0825a20384eb608b8f6ed0e4e1b56f0
// input: apps/web/app/(main)/points/mall/page.tsx 592ce9daa327fe1cdfa5ec7d8926ecec2ff4ede9318e81691cc701225fde9d00
// input: apps/web/app/(main)/points/page.tsx 604e4d2121bc3f5c20d46e4f7ef5cabeda4b8bf2693798d107978fe280f34960
// input: apps/web/app/(main)/points/sign-in/page.tsx 8cce1e12a3a55a3b5ff5842b469c2b2c3dd896c29c31d661407bbbf630c0cbad
// input: apps/web/app/(main)/points/tasks/page.tsx b4f18bb1f8b24abb31d7d206bca7e68e77932438ae82463f2ee45bc22a88e738
// input: apps/web/app/(main)/pricing/page.tsx 5e5dea890556bdabeda37bcb60beac95f87c99dd370b9e4cadf1be636f7d6755
// input: apps/web/app/(main)/products/page.tsx c2d683f44fe1bdd7ee3fefc13ffb2fc845fa65d3a6df6c647c478fd6dfbf522e
// input: apps/web/app/(main)/publish/account-pool/page.tsx 7ac3fc69c636597b636122442783c429b2288a6fa7459bad3191f5f22a37e403
// input: apps/web/app/(main)/publish/accounts/page.tsx cc32aad07b1f30430fd7f4ab1c8c54bdded1de3880962f61f6b104dfe7fc1fcb
// input: apps/web/app/(main)/publish/ai-draft/page.tsx 36023d021d8e34b8d3c6657c102107dfb8ebf610c86f6364a6400083175bb36e
// input: apps/web/app/(main)/publish/analytics/page.tsx caa3c4508815c6dfa8e180b8d229a683b48cd1687c4ec4e25ec46bf24ce55b95
// input: apps/web/app/(main)/publish/calendar/page.tsx 35b626d295fdf43adbe281947a7184315bcda94a00fb912e9e300e193d505f89
// input: apps/web/app/(main)/publish/history/page.tsx 4cbd4c52db5a6b48e21384ea2c8b7485b84834196eaa94fa49f0bc3eb6209a63
// input: apps/web/app/(main)/publish/monitor/page.tsx 71530795edd574b4f3f887661368dd3f4cec749faa7df6587e8cad28481f71e6
// input: apps/web/app/(main)/publish/new/page.tsx 79e732a7b136f3000b82054ea95dbc8e1ffd5162ac48c54aa0af9ae8a9ed9c75
// input: apps/web/app/(main)/publish/page.tsx c8db96a527dec17f81d00d0195ba83a0170b7ef84bc975fb318ec5f98ff384cc
// input: apps/web/app/(main)/publish/workspace/page.tsx da6ada793821e8ba11f909dc37178b53fba97db4beaf42089b58e17f50c60d0e
// input: apps/web/app/(main)/purchase/page.tsx 9b9037ab03cbfdad16c70fbc52f51f7030a69d6b495c8eeb7b35eb5fe0765d5d
// input: apps/web/app/(main)/qoder-reset/page.tsx f09de8c08ab8d1448a9c171aec43138b116ad67b0c572509f0559738ff617ad9
// input: apps/web/app/(main)/ranking/page.tsx 0c3dbe7c4c39c1a653242c038e74c219e766dd1354485e58d4a005ba792aafdb
// input: apps/web/app/(main)/rea-capabilities/page.tsx e34580cab1f3e5fb4cf832d14ae85be6fe0f409c555114077991c1f6f37d4e3e
// input: apps/web/app/(main)/recruitment/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/recruitment/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/refund/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/refund/page.tsx 0c395170fbde2ab7e0dbc57005018229a890b88eab5aebdd9bb043d8bb7df64e
// input: apps/web/app/(main)/registry/page.tsx c18041bdb52da50b5c5cba4a7fb3b34201f9f05acc52f7eb924f4a0a6d7aa23e
// input: apps/web/app/(main)/remote-terminal/page.tsx ee8094697ac3ce3cad15d3eb5341396b30ad5ac71bd7b1018d016894307666c3
// input: apps/web/app/(main)/remote/page.tsx f6204a650ffc1a7ab4784321260a9daf66dfe4bd610c4ad47997d31fc1249e21
// input: apps/web/app/(main)/repo-wiki/page.tsx 16902c89489dad0753d65aa1c37c8ddb9e2b43ae37318873acfc12cba89c9afc
// input: apps/web/app/(main)/resources/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/resources/affiliates/page.tsx 328a1d143d0a5cfb197748ca15940ceac786a31ad6d511f0bac8caf1ba7cfd3e
// input: apps/web/app/(main)/resources/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/resources/page.tsx 13593e88c67e96f895e0a2cb6f23fe61ba2ad2ae7a4fa38de9c96555e361a30a
// input: apps/web/app/(main)/rules/page.tsx e8e317da7b0d071e47801e93643768ce86ada82117db965915294c3ce60bee41
// input: apps/web/app/(main)/s/[code]/[[...pagePath]]/page.tsx f2faa58dee17e642711bc6a249c8d6e7e8f6b5bd497ed8798a2b6cf71e39c0e7
// input: apps/web/app/(main)/sag2/page.tsx c0cbceb953439ebe9b84888ff9db1c62ee21c407daadc4e72bc57511ec47eff8
// input: apps/web/app/(main)/schedule/page.tsx 9236380ef699a1d681381c60219d901d7147198265985a129dc6df0cead6c1f4
// input: apps/web/app/(main)/search/history/page.tsx d3f2486fbd5f6a743dd03a4c5f2a784273c0f89d27a5f0206581d4f9f9158104
// input: apps/web/app/(main)/search/page.tsx 58dbed540240da9d698d89165a1a029bbe8a07e0fb378ff8ed10a7ad9f001057
// input: apps/web/app/(main)/security-audit/page.tsx acf263013c8b2af76a0c4530999e29f1794c02e4a8613d0b35bf5a5bc7d06ef0
// input: apps/web/app/(main)/self-healing/page.tsx 1636687b88fffce8f08067706697f2badd91b348b41af0f918d07f65f14530f2
// input: apps/web/app/(main)/self-media/automation/page.tsx b54717179ffe51f14ce040de23e90cac0159195fd63a3414c9eeb9430466d64f
// input: apps/web/app/(main)/self-media/koubo/page.tsx 6fe0a765ad864ce45b6b0645cdacdf5cb3f5d0ddb22507cff4148bda54800e4d
// input: apps/web/app/(main)/self-media/wechat/page.tsx d17882ab739794201d7fbaef6ce3244c1e64fb3b3eb4e5ddb6bbcd0da7d5b1be
// input: apps/web/app/(main)/services/page.tsx b54ca5c46d6700ea0fd78c5cac5efde5d04098a2be51feba7d745667d6dc7c8b
// input: apps/web/app/(main)/settings/account-deletion/page.tsx fe1ef498f85ba1627bc6e0ff28cd3a3c8b7a3438f16644c240163d4b54539d82
// input: apps/web/app/(main)/settings/activity/page.tsx 91b938248a50c7f85bf375a5ce6688671d78d416b45ff5db1352f444c64ea63e
// input: apps/web/app/(main)/settings/agent-security/page.tsx fd62eba71341f5b319aac45955e6fb250f63554b3c6eca9667ec0322835de7e4
// input: apps/web/app/(main)/settings/api-keys/page.tsx a7dbc19c182b692c6afb78b272e168cb450c2233399d9683c5ad41765202f727
// input: apps/web/app/(main)/settings/appearance/page.tsx 689a1a172d9d012bbe56f18080cf28fca829104b67a8f896e3314a605d58720c
// input: apps/web/app/(main)/settings/authorizations/page.tsx 40a134967e4d0edc1c3917d22904865955a054db79cf3b1cadff72fc1f5582ec
// input: apps/web/app/(main)/settings/billing/page.tsx 210221cb4cad140292e8761128e52ac6dd904537873f2e7e795fef542b740560
// input: apps/web/app/(main)/settings/connected-accounts/page.tsx c66d5be4924bbd27a2658f45a82cc5d5de73e642830f13769e4d74337d0a6435
// input: apps/web/app/(main)/settings/dashboard/page.tsx a2b3e6e2c7996831c464d7a19943283f43d1f7a577b176cd5404ff0b340b9fa7
// input: apps/web/app/(main)/settings/data-export/page.tsx 6f73c0f50fa2de2d95ebb751800e14036f2a0d3dbf63c11f43b331bc89c019a7
// input: apps/web/app/(main)/settings/data-rights/page.tsx 83b66e8712087acb86364da3a4326cd40e6262360c2a2e08b6d97a14738dedda
// input: apps/web/app/(main)/settings/devices/page.tsx 5e583bd5b32103a24753f47ae87147e647168256336a0188f00ea0ead8b50e69
// input: apps/web/app/(main)/settings/gateway/page.tsx 4eef35b03c2dbdef89ee8baff5d817d53877f8ba5b13218e177ea03a6fd1049e
// input: apps/web/app/(main)/settings/icp-record/page.tsx 6524629dc5a9d07d534922c7c447a7ad8e5f18f3fcb2540fe5a81bc69c287d4e
// input: apps/web/app/(main)/settings/import/page.tsx 3128fcd5ecdbc3faf1dbb5caa7ea10db9ba7f2f8f10ce15ac5dbfdbbe1dc32d0
// input: apps/web/app/(main)/settings/llm/page.tsx 44e65d6154b30768301dc12175cdd7fd51825dba2744fc4a8035c7ad723db1f9
// input: apps/web/app/(main)/settings/login-security/page.tsx d7443949d82169341f8c63de9f37e56bf6424dc424635d4c9e4b2f3d55139259
// input: apps/web/app/(main)/settings/model-record/page.tsx 3b22aff08cb640bc071cc56645841d003d647d3a8a029956437557631007c23d
// input: apps/web/app/(main)/settings/notifications/page.tsx e9e1738050133d7d0f2d2f4902b7463133ec21e942332cb64e3f485a299021f5
// input: apps/web/app/(main)/settings/page.tsx 105e3dff21272ee77196a793f4bf7efe4b08697eeb6bb055876494f50450af4c
// input: apps/web/app/(main)/settings/preferences/page.tsx 2069759313970c0061b623ca705f99d1b3d3675c72f74c2b5b90d2cdf7a74cbb
// input: apps/web/app/(main)/settings/privacy/page.tsx 811a7492e11c5befb0ad9dba32aa2b02a1dbe54bd417b952415bbb1afe1f1724
// input: apps/web/app/(main)/settings/security-log/page.tsx 870273b68b6396e87540bb193dd26f830bdade04309cfd477f206ee806f2f028
// input: apps/web/app/(main)/settings/tenant-apps/page.tsx 2dde532de519a3d8521ca36aa195921fc940d15db9617d8c45a1827dcac98779
// input: apps/web/app/(main)/settings/usage/page.tsx 07ef54b204561a9c6cda33f325410b673cbf1e4e860c54f13da41b576eaf52d5
// input: apps/web/app/(main)/share/[code]/page.tsx 167c448e4b4a8fc29be5687451d9507f01ee71ce9633cc34fae01875dea45992
// input: apps/web/app/(main)/share/page.tsx d5df784435de4fdc6af70d10d3c1dedeaa4359289d56e9d4da7778f0acddb552
// input: apps/web/app/(main)/skills-market/[id]/page.tsx 22c9297245a249350e204aacc1e1e978198704afda124abd0e11d6e06c91f8f9
// input: apps/web/app/(main)/skills-market/earnings/page.tsx 8de63839b106c310dac56237e9255e4c9f3011727a1a572762fed50a77e54097
// input: apps/web/app/(main)/skills-market/page.tsx 141187001cb72361a16881334e39beca3d32e0fea9f97b662200ac9d3e60666a
// input: apps/web/app/(main)/skills-market/purchases/page.tsx 2352d1a37088e60a2a276066148700067eb7c905d1eabaa9dc4015ab63d25b08
// input: apps/web/app/(main)/skills/market/page.tsx ab5bd87c836dec71f059873bfa34dfffb5b02538dfcf74d89814bdcd778397d7
// input: apps/web/app/(main)/skills/page.tsx 38765932b5d79e111a9d91fa22317363d4be64742dd17ae1e1d012e9cd098f40
// input: apps/web/app/(main)/spec/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/spec/generate/page.tsx 3a3bbaf8edbafa6e572f664fe9ec0e5e237e5a7feb241002cae38b25b218395b
// input: apps/web/app/(main)/spec/page.tsx 0f59821c94619cfbea36a147e29d4d21ab8d28e0c86c0c096501690e48e129d0
// input: apps/web/app/(main)/spec/templates/page.tsx f3282599480c275eb848bde5aacc8c3b7d51e7bf641c93bba11d4fcc0cc39e85
// input: apps/web/app/(main)/sponsor/page.tsx 68880f94f6ba6021dd6f4353d3fd40a8b20ed6a6fa2dd24738f63b42aa01a3cd
// input: apps/web/app/(main)/start/page.tsx 87d0ab1e9758b4a49012a15648ae7f1c58ef7e665fa44469cb21e8c7ebe83a29
// input: apps/web/app/(main)/stock/page.tsx 9c581102c64fa9d5e14f9e2757c14088e0b1874acc479c54cb9316a336599127
// input: apps/web/app/(main)/student/certificates/page.tsx 275ca6d4cbfbea1023d69814ee11e08158f9b0542854172aee2b315487dd3543
// input: apps/web/app/(main)/student/my-articles/page.tsx 7c93fd868ba02787d021c5eead6eaae9d01de6b7b2ca1b49f9147ed38ed0c753
// input: apps/web/app/(main)/student/my-asks/page.tsx 1b70408c4561e2f0013bfe3ba7c994d84f615402cd014cf2c97636767a1d63e9
// input: apps/web/app/(main)/student/my-circles/page.tsx 28b39e6d2f29a059a3c4c78550a0e06f15ded21e8d4a67868e463f6393138ee9
// input: apps/web/app/(main)/student/my-comments/page.tsx 91f4de4a9ee680af7fb1654a6807f9cdfb5ff5449809900b8c5e515b729ddb4e
// input: apps/web/app/(main)/student/my-lessons/page.tsx 1971e269cce5a57a7b74c2355c34fbe838a43e893f3430a3664685a0504e53f3
// input: apps/web/app/(main)/student/my-resources/page.tsx bf231e2390f94da00ee59649ed53da2196eb49f5950daa5b70e32dd4a58c9573
// input: apps/web/app/(main)/student/notes/page.tsx e91485a4dba7196a56e4c86fa34778b8857a851de04f5ff61d379d5cd4d88b5f
// input: apps/web/app/(main)/student/offline-records/page.tsx e96c919275c8f747f13c31a607d4ba096fa65beb4912b4c069f5e13d03073b14
// input: apps/web/app/(main)/student/page.tsx d69c4f3601e1fb27f4be17d551765138850aaec3351f91e77f6189a98bd0e266
// input: apps/web/app/(main)/student/papers/page.tsx 50e889d41256cca7775bbf6b7fd476d7ab5c3e72f1991e84c482e9397dd0f047
// input: apps/web/app/(main)/student/wrong-book/page.tsx 33bc865aae8aea65ddbff077a3e1db7630fcb86662a90950870c1200517bbd93
// input: apps/web/app/(main)/subagents/detail/page.tsx 984254f7629aa023a7c03c41296bd1170dd8a986e7d14635b8beb70d4b844a35
// input: apps/web/app/(main)/subagents/dispatch/page.tsx f859d64175f1993f9683305567ef22b0c316800ae18662b648e52a01131f4654
// input: apps/web/app/(main)/subagents/page.tsx 9e9d80aecd11c61d91b800e70dc7f3dd32df830f618598dd9d25d3c4abb79f9b
// input: apps/web/app/(main)/subagents/topology/page.tsx 89be08bba1b6f0c0067a69e501d2cb13b85a549c3b3a5e262897ca7117457b36
// input: apps/web/app/(main)/subscriptions/page.tsx 3f9025e33cc27dae85d9ab934f480dcd3aae89efe70352f6eca71e9124d20150
// input: apps/web/app/(main)/super-agent/page.tsx 55699bd5a4d6045197e820dec254e1be649090d38ed18cec988858c1053d8a1a
// input: apps/web/app/(main)/support/page.tsx 277f8ca69451aa38b2a12236c8c5d5fd2fda267ff50576fb1db311d2713f7060
// input: apps/web/app/(main)/tags/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/tags/page.tsx 3bde9a4c74f9d2d5b7c47b12c663ace857f439ffcce3b9936f45fb9161548fc8
// input: apps/web/app/(main)/task-receiver/page.tsx d2f7ec24e0bcc2e4290862e6e996b4e4ea9c9a632e5cc9839b542a31089f718f
// input: apps/web/app/(main)/team-knowledge/page.tsx 4803178f5f5b7088709f655dfa92189fe99589aa987ca4371bf856eb3f86f4f2
// input: apps/web/app/(main)/team-memory/page.tsx a3a6955b033324ed4102d3161c21e3ddae020de4c406de9ce3e1aebfe52d30ac
// input: apps/web/app/(main)/teams/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/teams/page.tsx 0d3525961763058a8b88f104f616b87640eabee8236deb1452b5679d2ca77995
// input: apps/web/app/(main)/token-value/page.tsx 9ae51f67ad42b1d62f8424fb1baa712f411fcaf124ee783fb4f72cdff91f9568
// input: apps/web/app/(main)/tools/exchange-rates/page.tsx d3703c3e8c4b512e9a957ab2bba5bb2e9f96208ea72ede0f81b5f54116d1c178
// input: apps/web/app/(main)/tools/page.tsx c9a87b7fe024a42b57acda6d9044bfb283ec8b37f32eeaed1e173cf7f5492df5
// input: apps/web/app/(main)/tools/pdf/convert/page.tsx 054b1743f0143185813f1a0603b31fc22fbdad8d0c626ed700e44d6b69ee5e9b
// input: apps/web/app/(main)/tools/pdf/merge/page.tsx c9f4fdbb9f2cd66760862f40cb82e8dd79b1c853a1b67a6cfe917915c242f3dc
// input: apps/web/app/(main)/tools/pdf/page.tsx e82f5e57e3c59cf5f667dadd75eb4d7776b961632db48a4e4468a917418e728e
// input: apps/web/app/(main)/tools/pdf/split/page.tsx 6fbd4e5b8afd156b72b8cee9c27ea9f4ac0a7857b9c44a80ee30fd9d515bead4
// input: apps/web/app/(main)/tools/pdf/watermark/page.tsx 00f3dd02c791233bc3d77885a95b066e0673febf76153417b1ed60fff281ad05
// input: apps/web/app/(main)/tools/voice-stt/page.tsx 31416fdb72109b61144cc8ef74eb0670b56e15d1b8c2321dab0e870f218e1c19
// input: apps/web/app/(main)/topics/page.tsx 739f9ee7a5693bebbda2c6e569bf9d7e63f9c98f8e12789ef0ad2af86fa1edd7
// input: apps/web/app/(main)/traders/page.tsx 7099c6c077da4bb886c912558e8242e47324b529d794b29de167db71d1cebbf3
// input: apps/web/app/(main)/use-cases/ai-design/page.tsx db3a2a7b9ba4bef40cc4aae17ac353aa008801300cc8bce2c9506ae6993aa074
// input: apps/web/app/(main)/use-cases/ai-edu/page.tsx 8b860560d738865f8f339db918ed7ac9ce90d296dcd9f70e11bd5466bbea106d
// input: apps/web/app/(main)/use-cases/ai-marketing/page.tsx 9bd5de87e09bab742caf0be0a05346fbbe88c0209bab0278d41ac4b1a1ad2d7d
// input: apps/web/app/(main)/use-cases/ai-research/page.tsx 2e489e616a081467b5db7008f57c55e4fbaf427b17996333527b4977f8862b0c
// input: apps/web/app/(main)/use-cases/ai-translation/page.tsx cd2881b66dbbdec25704705dd451602425f3a5feb2bde02b7a78d0a001b45280
// input: apps/web/app/(main)/use-cases/code-assistant/page.tsx 82834d61525c2ea679c45b59ad43a3ba5fda0caf0b4c6257211a3738dcbf6f78
// input: apps/web/app/(main)/use-cases/content-generation/page.tsx ef17678ce1e00f8917a9527f0a2fdf61ef18d2cf9fb194c1c6684c91ec327242
// input: apps/web/app/(main)/use-cases/customer-support/page.tsx 51c63f50ce4e85e4ddd7970fcc733e90e6e386f57e6da63a4308a19013219036
// input: apps/web/app/(main)/use-cases/data-analysis/page.tsx 68b231e40ebbb82aa410e3d58dcd4b0e1d700169748e406536be7050c8046ce6
// input: apps/web/app/(main)/use-cases/hr-recruiting/page.tsx 92c1e701b0ffe31b33abfed8cccc8211ed77ace9fbb78a9782aa61ccc330a571
// input: apps/web/app/(main)/use-cases/it-ops/page.tsx 546a6fa11fbc860b6c99cbcb489e6ed18a661fcafe5574f928fa7064969d190e
// input: apps/web/app/(main)/use-cases/knowledge-base/page.tsx a3c2d27f0519b37331c0f0604281f085547c71e42d4e94f1e63dd7c073543707
// input: apps/web/app/(main)/use-cases/market-analysis/page.tsx d4d87f25827ac34c2acde7ec896b323f2f2700556ccc4e3029eaa06c607a1cdf
// input: apps/web/app/(main)/use-cases/page.tsx cf9149ca1875c1fe23697b6520b4b8ef0ab75176a2d0709b443005cbc9075b23
// input: apps/web/app/(main)/use-cases/product-analysis/page.tsx cba45838df288677c681969b17386dce2f5d93dddb71dd1f114c448baf1b5f44
// input: apps/web/app/(main)/use-cases/sales/page.tsx 1dcc287951da0f40af5678edec54de9f350ad891fb1091b319287b9b55d799f7
// input: apps/web/app/(main)/user/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/user/articles/page.tsx 5b35c42c21d93384716cbb981da0a82805303f86ce6a32b987820dfc308a11e5
// input: apps/web/app/(main)/user/ask/page.tsx 9909fc40ec06847a3048403ac0775aa928ada04704af2bc654ffe316209f3588
// input: apps/web/app/(main)/user/circle/page.tsx 23a98999ae0fb5ccb9c204f92cc4c81657546a67e51a1b6b74d471813b68aec9
// input: apps/web/app/(main)/user/comment/page.tsx a7f783fae5508533de3f7fbe3b6583245675b85effe624cfbb7852a1841ac0dd
// input: apps/web/app/(main)/user/exam/page.tsx 6affc12c6cba4c129ceb9378bcc41ebfb41e72be4a71f5904a0d27253a0cf7a0
// input: apps/web/app/(main)/user/fans/page.tsx 6fd5c76f4f0133ea182df6e77f9046a8b6615bad862450b027ee46b3788b330b
// input: apps/web/app/(main)/user/follow/page.tsx a62775f2c9ac0b6a6edc5df211c98f382d04bd7fcfa8397cb3cb5bda8a67a071
// input: apps/web/app/(main)/user/learn-record/page.tsx 50e2fa082e199e708fe124ba2a525cf9b4f7ba5260f0cdf3dccf93cda4e9bd86
// input: apps/web/app/(main)/user/page.tsx 90e1734021e341936e8414bbeece0e57c26a418454139749805082f243b1370b
// input: apps/web/app/(main)/user/profile/page.tsx 4340cccfcff4f9e51a04af71215d138849eb2a4fa6fc5f14e60a2b5421abbd8b
// input: apps/web/app/(main)/user/qr-code/page.tsx e06e8d8b6465fc55882ba873910862cb81498829654a6e42d9f2231358b55e8d
// input: apps/web/app/(main)/user/realname/page.tsx ce1f697302a95e29343ca2f596b19ffb2148b9e3538d5f5cf6c77e21b1388807
// input: apps/web/app/(main)/user/resource/page.tsx 2fe58cd0241be1aad53bbb3a48b65753be249ef5335220b79749504b32f5248b
// input: apps/web/app/(main)/user/security/page.tsx 4918a9e989591f6575e71b4e2f5b7703c59d4c4b88ef03a50c467b1a7ab811b3
// input: apps/web/app/(main)/user/sign-up/page.tsx 524d9239b1c452e1dc955a549959c16b584b8d27e9b5da6390d32040c5663bd9
// input: apps/web/app/(main)/user/subscription/page.tsx 740404d99f95da00bd130bb6efc794f47d829316eee4119326f70c05fc21c33a
// input: apps/web/app/(main)/vip/credits/page.tsx 157fdd080aa31aca772c6af8786986ab16b7f6dcb9ee08dcdbb8a0da00f38958
// input: apps/web/app/(main)/vip/details/page.tsx 47d356812c1b9b7e655f24a4667a804575da06cf6b5a1c60153cf5f3a037c6e0
// input: apps/web/app/(main)/vip/enterprise/page.tsx c53caa4df1b224851fd752a15659f34f87d256151116ee23bdd3069e493f9760
// input: apps/web/app/(main)/vip/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/vip/referral/page.tsx 323898cb0c8a71c29031746be1bfdfd57d5fb13a85b497631642cacd889ef42c
// input: apps/web/app/(main)/vip/refund/page.tsx 38657ec3bec0c17b7408ee7c8d809c9443407e1ab453466ae540d275ed143f88
// input: apps/web/app/(main)/vip/trader/page.tsx 1c330918623d8b2605ca3c3741cde0c6217cf2cd15ebd012055060942930d588
// input: apps/web/app/(main)/voices/page.tsx 2e5b1e3432b3c288480bbd46ac2bebf27722781b9b1abfab2096b748171e79d3
// input: apps/web/app/(main)/wallet/bank-cards/page.tsx 2d55243adec5423b4b08e5b6a7315f24d4c9978591624231cdab3f9b8e98c824
// input: apps/web/app/(main)/wallet/page.tsx a52527b5a6cf0c9fc9248c911b8ca0a4a17d75485da29ac727d2ff95b72ac715
// input: apps/web/app/(main)/wallet/recharge/fail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/wallet/recharge/page.tsx 79d45e75d23d6eb453b798655f1a34a0875819b3ea6f41c60ec9f02be7ec0e4b
// input: apps/web/app/(main)/wallet/recharge/success/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/wallet/withdraw/page.tsx f2fe938d45eecda12d718fec55a51d4ad253f83cdf1408d182c56494488fea87
// input: apps/web/app/(main)/wallet/withdraw/records/page.tsx c2259d30c768acf0f15b5147ef679207db92cdd2c5b661d69cff6c66fd30c6ed
// input: apps/web/app/(main)/web-tools/page.tsx 77cdbc332e35d6bc79e38f113fa246a587a1c44864e92aa3baff01ac959e6d6a
// input: apps/web/app/(main)/workbuddy-reset/page.tsx e8f6797d00dab9b1c71316e7fdc7d1ab2ea7681389e824bdf61f59a7582aff37
// input: apps/web/app/(main)/workflows/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workflows/instances/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workflows/page.tsx a9a2125cd9f588ddfe7994d3714e9d72563d3fe4d5d06de5cad8674546f3f549
// input: apps/web/app/(main)/workspace/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workspace/page.tsx cf9a4e4b31722b353c004e7a61c22fc4f7c3a7e8f206cf811f1b496462ea9dd6
// input: apps/web/app/(main)/workspace/permissions/page.tsx 8a6e4c46d0c5a431fcc38670730c5cfdfcc6163e3bc1424a737beb40bb48c5a4
// input: apps/web/app/(main)/zh-TW/use-cases/ai-design/page.tsx b9f6145e08ffb2508ec59326f51178841aedd25444337fb929fed511d5b24cc4
// input: apps/web/app/(main)/zh-TW/use-cases/ai-edu/page.tsx 18d79b4cbab13cbe62aa3988c4b21c161ee640b5c1d10fd551dd10a48d6696ac
// input: apps/web/app/(main)/zh-TW/use-cases/ai-marketing/page.tsx 10b871136782a1006b5e77963692fac719576b35d7b39723a50bef16501e8c3b
// input: apps/web/app/(main)/zh-TW/use-cases/ai-research/page.tsx 0d4ad81477e9279799647d77beaa86e672de86500b7cc1ee5f7442f92dd50cc1
// input: apps/web/app/(main)/zh-TW/use-cases/ai-translation/page.tsx 24c4d7ebd95ca0ce175013fff7538a1aa4cc0ea810574b571d4f36cb0d771243
// input: apps/web/app/(marketing)/page.tsx 439650cb0c011d0baed59f6c824cd47221eaffaf686f22fb79118eefd1b4d9df
// input: apps/web/app/(pilot)/shared-pilot/page.tsx bc55f74a3df9675511bf5b0f9f295448dd9d92ba834235b35c5fcc08e817a6ef
// input: apps/web/app/browser-pip/page.tsx a698e3124224fcc0ef69cadd6004e91a50090b2ba44a55ed2db654a74810526a
// input: apps/web/app/e2e-harness/markdown-stream/page.tsx da979112451fb93b65b21a631fb27e6c3fcfeb2d8f9a89f7f69d12a52cd98f13
// input: apps/web/app/en/agents/page.tsx 1f60fa092a419d939057230dd57c71fce0d6ac90cedbcb8ce176ad0fc1c90ae4
// input: apps/web/app/en/docs/page.tsx 52571b8e33f8b5890886b06d6842ab70c23e222d38151d6c2af8aea2a0fa5ce4
// input: apps/web/app/en/models/page.tsx 36e19d738362fe71e211f50a6e44764b8a1d5d0810d70f682e8b4a72659617ef
// input: apps/web/app/en/page.tsx 66d82e595915d675de63e40530e8e5649d9e778f84034459c2bde1ec75beec71
// input: apps/web/app/en/pricing/page.tsx 804a3367fbb67e2fea1422c6e8b6d120496354e82c264fe1b283cc35a7f6aec0
// input: apps/web/app/forbidden/page.tsx 7e66da391b84e4d0d9f04663f7080dd7ac926b44bd5823780a5e3bd88d9d990f
// input: apps/web/app/gen-ui-audit-verify/page.tsx 23578c6aae8c3e37d2d647684a37dffa129e7275846fd5424ea050ff8e43e8b2
// input: apps/web/app/h5/share/[code]/page.tsx 167c448e4b4a8fc29be5687451d9507f01ee71ce9633cc34fae01875dea45992
// input: apps/web/app/login/page.tsx 3f64d0db525b883d412f8b20361a03067da26adac4823aeec328fd0ff74e89b5
// input: apps/web/app/m/master/page.tsx c20be140370ca9afd3489d1b10ef6f15b20b043fe2573c4dfc60ed8670cc8b2a
// input: apps/web/app/sso/[provider]/page.tsx fd34930f90d675b52341e38b24b81dd11ee6927b07fba100795a7406f63b748a
// input: apps/web/app/sso/auth/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/sso/dingtalk/page.tsx 64f99922068bb205c61f970f25e60d57130099226a50b9e87cdda19264463459
// input: apps/web/app/sso/login/page.tsx 21481e01d3da5a4832d7862a1e6fef62bcedd41cfdee76c0da05580892053077
// input: apps/web/app/sso/mobile-auth/page.tsx f6c51a1ea23764b025e27b0dcd5af679feb42a42404a08dd4b0c905e2b2dcfc0
// input: apps/web/app/sso/redirect/page.tsx bdf4f937090bbd2036ff68e338493a2c33db74535aea56f609dede6afd68cec5
// input: apps/web/app/sso/register/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/sso/wecom/page.tsx 35efcf616fc264c76204fb3d155f464682cd239b37965652b930391e0e7144b6
// input: apps/web/app/status/page.tsx 45cc0df439e8b18ccc4d7ae55a33c65eabaabd2d2145ddc50d797b6699ba17b2
// skipped: excludedTopSegments(sso|h5|api)=9 pages; duplicatePaths(保留先扫描到的)=0
// generatedAt: 2026-12-13T12:05:14.411Z
// IHUI-GEN-PIN-END

export const UI_ROUTES: { path: string; param: boolean; group: string }[] = [
  { path: '/', param: false, group: '' },
  { path: '/a2a', param: false, group: 'a2a' },
  { path: '/about', param: false, group: 'about' },
  { path: '/account-pool', param: false, group: 'account-pool' },
  { path: '/activities', param: false, group: 'activities' },
  { path: '/activities/:slug', param: true, group: 'activities' },
  { path: '/admin', param: false, group: 'admin' },
  { path: '/admin/about-us', param: false, group: 'admin' },
  { path: '/admin/advertise', param: false, group: 'admin' },
  { path: '/admin/agent-rules', param: false, group: 'admin' },
  { path: '/admin/agent-task', param: false, group: 'admin' },
  { path: '/admin/agents', param: false, group: 'admin' },
  { path: '/admin/agents/categories', param: false, group: 'admin' },
  { path: '/admin/agents/examine', param: false, group: 'admin' },
  { path: '/admin/agents/settlement', param: false, group: 'admin' },
  { path: '/admin/agreements', param: false, group: 'admin' },
  { path: '/admin/ai-cost', param: false, group: 'admin' },
  { path: '/admin/ai-feed', param: false, group: 'admin' },
  { path: '/admin/ai-gc', param: false, group: 'admin' },
  { path: '/admin/ai-metrics', param: false, group: 'admin' },
  { path: '/admin/ai-models', param: false, group: 'admin' },
  { path: '/admin/ai-pricing', param: false, group: 'admin' },
  { path: '/admin/ai-skills', param: false, group: 'admin' },
  { path: '/admin/ai-world/sites', param: false, group: 'admin' },
  { path: '/admin/announcements', param: false, group: 'admin' },
  { path: '/admin/api-debug', param: false, group: 'admin' },
  { path: '/admin/api-groups', param: false, group: 'admin' },
  { path: '/admin/api-logs', param: false, group: 'admin' },
  { path: '/admin/api-platform/apps', param: false, group: 'admin' },
  { path: '/admin/api-platform/billing', param: false, group: 'admin' },
  { path: '/admin/api-platform/packages', param: false, group: 'admin' },
  { path: '/admin/api-platform/usage', param: false, group: 'admin' },
  { path: '/admin/api-usage', param: false, group: 'admin' },
  { path: '/admin/articles', param: false, group: 'admin' },
  { path: '/admin/asks', param: false, group: 'admin' },
  { path: '/admin/auth-accounts', param: false, group: 'admin' },
  { path: '/admin/auth-dept', param: false, group: 'admin' },
  { path: '/admin/auth-find-info', param: false, group: 'admin' },
  { path: '/admin/auth-role', param: false, group: 'admin' },
  { path: '/admin/auth-user-vip', param: false, group: 'admin' },
  { path: '/admin/auth-veri-codes', param: false, group: 'admin' },
  { path: '/admin/backend-health', param: false, group: 'admin' },
  { path: '/admin/backup-jobs', param: false, group: 'admin' },
  { path: '/admin/behavior', param: false, group: 'admin' },
  { path: '/admin/behavior-analytics', param: false, group: 'admin' },
  { path: '/admin/bi-dashboard', param: false, group: 'admin' },
  { path: '/admin/carousel', param: false, group: 'admin' },
  { path: '/admin/certificate', param: false, group: 'admin' },
  { path: '/admin/certificate/templates', param: false, group: 'admin' },
  { path: '/admin/channel-quota', param: false, group: 'admin' },
  { path: '/admin/circles', param: false, group: 'admin' },
  { path: '/admin/circles/dynamics', param: false, group: 'admin' },
  { path: '/admin/clawdbot', param: false, group: 'admin' },
  { path: '/admin/clawdbot/analytics', param: false, group: 'admin' },
  { path: '/admin/clawdbot/bots', param: false, group: 'admin' },
  { path: '/admin/clawdbot/health', param: false, group: 'admin' },
  { path: '/admin/clawdbot/messages', param: false, group: 'admin' },
  { path: '/admin/clawdbot/permissions', param: false, group: 'admin' },
  { path: '/admin/clawdbot/sessions', param: false, group: 'admin' },
  { path: '/admin/clawdbot/tools', param: false, group: 'admin' },
  { path: '/admin/comment-logs', param: false, group: 'admin' },
  { path: '/admin/comments', param: false, group: 'admin' },
  { path: '/admin/configs', param: false, group: 'admin' },
  { path: '/admin/configs-spec', param: false, group: 'admin' },
  { path: '/admin/contact', param: false, group: 'admin' },
  { path: '/admin/crew', param: false, group: 'admin' },
  { path: '/admin/crew/:id', param: true, group: 'admin' },
  { path: '/admin/customer-service', param: false, group: 'admin' },
  { path: '/admin/dashboard-stat', param: false, group: 'admin' },
  { path: '/admin/database-optimization', param: false, group: 'admin' },
  { path: '/admin/demand-audit', param: false, group: 'admin' },
  { path: '/admin/demand-audit/:id', param: true, group: 'admin' },
  { path: '/admin/demand-square', param: false, group: 'admin' },
  { path: '/admin/demand-square/:id', param: true, group: 'admin' },
  { path: '/admin/deploy-diagnosis', param: false, group: 'admin' },
  { path: '/admin/developer', param: false, group: 'admin' },
  { path: '/admin/developer-link', param: false, group: 'admin' },
  { path: '/admin/dict', param: false, group: 'admin' },
  { path: '/admin/distribution', param: false, group: 'admin' },
  { path: '/admin/distribution/orders', param: false, group: 'admin' },
  { path: '/admin/distribution/rules', param: false, group: 'admin' },
  { path: '/admin/distribution/settlements', param: false, group: 'admin' },
  { path: '/admin/distribution/withdrawals', param: false, group: 'admin' },
  { path: '/admin/docs', param: false, group: 'admin' },
  { path: '/admin/downloads', param: false, group: 'admin' },
  { path: '/admin/edu', param: false, group: 'admin' },
  { path: '/admin/edu-settings', param: false, group: 'admin' },
  { path: '/admin/edu/answer', param: false, group: 'admin' },
  { path: '/admin/edu/answer/card', param: false, group: 'admin' },
  { path: '/admin/edu/answer/online', param: false, group: 'admin' },
  { path: '/admin/edu/answer/programming', param: false, group: 'admin' },
  { path: '/admin/edu/certificate', param: false, group: 'admin' },
  { path: '/admin/edu/certificate/issued', param: false, group: 'admin' },
  { path: '/admin/edu/certificate/templates', param: false, group: 'admin' },
  { path: '/admin/edu/class', param: false, group: 'admin' },
  { path: '/admin/edu/class/members', param: false, group: 'admin' },
  { path: '/admin/edu/class/schedule', param: false, group: 'admin' },
  { path: '/admin/edu/course', param: false, group: 'admin' },
  { path: '/admin/edu/course/audit', param: false, group: 'admin' },
  { path: '/admin/edu/course/categories', param: false, group: 'admin' },
  { path: '/admin/edu/course/chapters', param: false, group: 'admin' },
  { path: '/admin/edu/course/pay', param: false, group: 'admin' },
  { path: '/admin/edu/course/platform-log', param: false, group: 'admin' },
  { path: '/admin/edu/course/trash', param: false, group: 'admin' },
  { path: '/admin/edu/exam', param: false, group: 'admin' },
  { path: '/admin/edu/exam/arrangements', param: false, group: 'admin' },
  { path: '/admin/edu/exam/categories', param: false, group: 'admin' },
  { path: '/admin/edu/exam/grades', param: false, group: 'admin' },
  { path: '/admin/edu/exam/papers-manual', param: false, group: 'admin' },
  { path: '/admin/edu/exam/papers-random', param: false, group: 'admin' },
  { path: '/admin/edu/exam/papers-template', param: false, group: 'admin' },
  { path: '/admin/edu/exam/questions', param: false, group: 'admin' },
  { path: '/admin/edu/exam/questions/:type', param: true, group: 'admin' },
  { path: '/admin/edu/exam/ranking', param: false, group: 'admin' },
  { path: '/admin/edu/exam/records', param: false, group: 'admin' },
  { path: '/admin/edu/finance', param: false, group: 'admin' },
  { path: '/admin/edu/finance/invoices', param: false, group: 'admin' },
  { path: '/admin/edu/finance/statistics', param: false, group: 'admin' },
  { path: '/admin/edu/learn', param: false, group: 'admin' },
  { path: '/admin/edu/learn/community', param: false, group: 'admin' },
  { path: '/admin/edu/learn/homework', param: false, group: 'admin' },
  { path: '/admin/edu/learn/live', param: false, group: 'admin' },
  { path: '/admin/edu/learn/maps', param: false, group: 'admin' },
  { path: '/admin/edu/learn/materials', param: false, group: 'admin' },
  { path: '/admin/edu/learn/plan', param: false, group: 'admin' },
  { path: '/admin/edu/learn/progress', param: false, group: 'admin' },
  { path: '/admin/edu/learn/ranking', param: false, group: 'admin' },
  { path: '/admin/edu/learn/recorded', param: false, group: 'admin' },
  { path: '/admin/edu/learn/records', param: false, group: 'admin' },
  { path: '/admin/edu/learn/remind', param: false, group: 'admin' },
  { path: '/admin/edu/learn/signup-batch', param: false, group: 'admin' },
  { path: '/admin/edu/learn/signup-batchlesson', param: false, group: 'admin' },
  { path: '/admin/edu/learn/topics', param: false, group: 'admin' },
  { path: '/admin/edu/organization', param: false, group: 'admin' },
  { path: '/admin/edu/platform', param: false, group: 'admin' },
  { path: '/admin/edu/reports/companystudy', param: false, group: 'admin' },
  { path: '/admin/edu/reports/lessonstudy', param: false, group: 'admin' },
  { path: '/admin/edu/reports/memberstudy', param: false, group: 'admin' },
  { path: '/admin/edu/reports/signup', param: false, group: 'admin' },
  { path: '/admin/edu/student', param: false, group: 'admin' },
  { path: '/admin/edu/student/detail', param: false, group: 'admin' },
  { path: '/admin/edu/student/levels', param: false, group: 'admin' },
  { path: '/admin/edu/teacher', param: false, group: 'admin' },
  { path: '/admin/edu/teacher/detail', param: false, group: 'admin' },
  { path: '/admin/edu/teacher/review', param: false, group: 'admin' },
  { path: '/admin/edu/user-platform', param: false, group: 'admin' },
  { path: '/admin/edu/zhs-identity', param: false, group: 'admin' },
  { path: '/admin/error-dashboard', param: false, group: 'admin' },
  { path: '/admin/event-bus-monitor', param: false, group: 'admin' },
  { path: '/admin/events', param: false, group: 'admin' },
  { path: '/admin/exam', param: false, group: 'admin' },
  { path: '/admin/exam-marking', param: false, group: 'admin' },
  { path: '/admin/exam/categories', param: false, group: 'admin' },
  { path: '/admin/exam/questions', param: false, group: 'admin' },
  { path: '/admin/exam/records', param: false, group: 'admin' },
  { path: '/admin/exchange-rates', param: false, group: 'admin' },
  { path: '/admin/feedbacks', param: false, group: 'admin' },
  { path: '/admin/fin-accounting', param: false, group: 'admin' },
  { path: '/admin/finance-ai', param: false, group: 'admin' },
  { path: '/admin/gen-apps/reports', param: false, group: 'admin' },
  { path: '/admin/gen-ui', param: false, group: 'admin' },
  { path: '/admin/gen-ui/ai', param: false, group: 'admin' },
  { path: '/admin/gen-ui/audit-ledger', param: false, group: 'admin' },
  { path: '/admin/gen-ui/drift', param: false, group: 'admin' },
  { path: '/admin/gen-ui/preview', param: false, group: 'admin' },
  { path: '/admin/gen/:specId', param: true, group: 'admin' },
  { path: '/admin/github-app', param: false, group: 'admin' },
  { path: '/admin/gray-release', param: false, group: 'admin' },
  { path: '/admin/help', param: false, group: 'admin' },
  { path: '/admin/home-schema', param: false, group: 'admin' },
  { path: '/admin/hr-approval', param: false, group: 'admin' },
  { path: '/admin/hr-attendance', param: false, group: 'admin' },
  { path: '/admin/hr-data', param: false, group: 'admin' },
  { path: '/admin/hr-lifecycle', param: false, group: 'admin' },
  { path: '/admin/i18n-dashboard', param: false, group: 'admin' },
  { path: '/admin/i18n-dashboard/compare', param: false, group: 'admin' },
  { path: '/admin/i18n-dashboard/missing', param: false, group: 'admin' },
  { path: '/admin/identity-proportion', param: false, group: 'admin' },
  { path: '/admin/im-channels', param: false, group: 'admin' },
  { path: '/admin/integrations', param: false, group: 'admin' },
  { path: '/admin/invoices', param: false, group: 'admin' },
  { path: '/admin/invoices/applications', param: false, group: 'admin' },
  { path: '/admin/invoices/titles', param: false, group: 'admin' },
  { path: '/admin/knowledge-rag', param: false, group: 'admin' },
  { path: '/admin/learn', param: false, group: 'admin' },
  { path: '/admin/learn/categories', param: false, group: 'admin' },
  { path: '/admin/learn/chapters', param: false, group: 'admin' },
  { path: '/admin/learn/signups', param: false, group: 'admin' },
  { path: '/admin/learn/topic/category', param: false, group: 'admin' },
  { path: '/admin/live', param: false, group: 'admin' },
  { path: '/admin/live/categories', param: false, group: 'admin' },
  { path: '/admin/live/lecturers', param: false, group: 'admin' },
  { path: '/admin/login-logs', param: false, group: 'admin' },
  { path: '/admin/logs', param: false, group: 'admin' },
  { path: '/admin/lottery', param: false, group: 'admin' },
  { path: '/admin/member-groups', param: false, group: 'admin' },
  { path: '/admin/member/blacklist', param: false, group: 'admin' },
  { path: '/admin/member/companies', param: false, group: 'admin' },
  { path: '/admin/member/company-types', param: false, group: 'admin' },
  { path: '/admin/member/departments', param: false, group: 'admin' },
  { path: '/admin/member/logs', param: false, group: 'admin' },
  { path: '/admin/member/permissions', param: false, group: 'admin' },
  { path: '/admin/member/roles', param: false, group: 'admin' },
  { path: '/admin/member/unaudited', param: false, group: 'admin' },
  { path: '/admin/member/users', param: false, group: 'admin' },
  { path: '/admin/members', param: false, group: 'admin' },
  { path: '/admin/members/levels', param: false, group: 'admin' },
  { path: '/admin/menu', param: false, group: 'admin' },
  { path: '/admin/menu-permission', param: false, group: 'admin' },
  { path: '/admin/message-overview', param: false, group: 'admin' },
  { path: '/admin/message-templates', param: false, group: 'admin' },
  { path: '/admin/meta-learner', param: false, group: 'admin' },
  { path: '/admin/mobile-adapter', param: false, group: 'admin' },
  { path: '/admin/model-pricing', param: false, group: 'admin' },
  { path: '/admin/model-pricing-console', param: false, group: 'admin' },
  { path: '/admin/monetization', param: false, group: 'admin' },
  { path: '/admin/monitor/alerts', param: false, group: 'admin' },
  { path: '/admin/monitor/dashboard', param: false, group: 'admin' },
  { path: '/admin/monitor/funnel', param: false, group: 'admin' },
  { path: '/admin/monitor/panels', param: false, group: 'admin' },
  { path: '/admin/monitor/wallboard', param: false, group: 'admin' },
  { path: '/admin/monitoring-dashboard', param: false, group: 'admin' },
  { path: '/admin/news', param: false, group: 'admin' },
  { path: '/admin/news/categories', param: false, group: 'admin' },
  { path: '/admin/notification-channels', param: false, group: 'admin' },
  { path: '/admin/notification-dispatch', param: false, group: 'admin' },
  { path: '/admin/notification-logs', param: false, group: 'admin' },
  { path: '/admin/notification-preferences', param: false, group: 'admin' },
  { path: '/admin/oauth-apps', param: false, group: 'admin' },
  { path: '/admin/oauth-audit-dashboard', param: false, group: 'admin' },
  { path: '/admin/oauth/apps', param: false, group: 'admin' },
  { path: '/admin/oauth/audit', param: false, group: 'admin' },
  { path: '/admin/oauth/tokens', param: false, group: 'admin' },
  { path: '/admin/online-users', param: false, group: 'admin' },
  { path: '/admin/operlog', param: false, group: 'admin' },
  { path: '/admin/orders', param: false, group: 'admin' },
  { path: '/admin/org-governance', param: false, group: 'admin' },
  { path: '/admin/oss', param: false, group: 'admin' },
  { path: '/admin/oss-config', param: false, group: 'admin' },
  { path: '/admin/oss/files', param: false, group: 'admin' },
  { path: '/admin/performance-dashboard', param: false, group: 'admin' },
  { path: '/admin/permissions', param: false, group: 'admin' },
  { path: '/admin/plugins-stats', param: false, group: 'admin' },
  { path: '/admin/point', param: false, group: 'admin' },
  { path: '/admin/point/records', param: false, group: 'admin' },
  { path: '/admin/point/rules', param: false, group: 'admin' },
  { path: '/admin/points-mall', param: false, group: 'admin' },
  { path: '/admin/post', param: false, group: 'admin' },
  { path: '/admin/private-letters', param: false, group: 'admin' },
  { path: '/admin/product-identity', param: false, group: 'admin' },
  { path: '/admin/projects', param: false, group: 'admin' },
  { path: '/admin/promotion-rule', param: false, group: 'admin' },
  { path: '/admin/providers-health', param: false, group: 'admin' },
  { path: '/admin/realname-audit', param: false, group: 'admin' },
  { path: '/admin/recommendation-config', param: false, group: 'admin' },
  { path: '/admin/redis-monitor', param: false, group: 'admin' },
  { path: '/admin/refund', param: false, group: 'admin' },
  { path: '/admin/refund/:id', param: true, group: 'admin' },
  { path: '/admin/relay', param: false, group: 'admin' },
  { path: '/admin/relay-param-ops', param: false, group: 'admin' },
  { path: '/admin/relay/account-pool', param: false, group: 'admin' },
  { path: '/admin/relay/account-proxy', param: false, group: 'admin' },
  { path: '/admin/relay/alert-rules', param: false, group: 'admin' },
  { path: '/admin/relay/auth-sessions', param: false, group: 'admin' },
  { path: '/admin/relay/capacity', param: false, group: 'admin' },
  { path: '/admin/relay/channels', param: false, group: 'admin' },
  { path: '/admin/relay/data-management', param: false, group: 'admin' },
  { path: '/admin/relay/discovery', param: false, group: 'admin' },
  { path: '/admin/relay/enterprise', param: false, group: 'admin' },
  { path: '/admin/relay/error-rules', param: false, group: 'admin' },
  { path: '/admin/relay/insights', param: false, group: 'admin' },
  { path: '/admin/relay/key-pool', param: false, group: 'admin' },
  { path: '/admin/relay/key-scheduling', param: false, group: 'admin' },
  { path: '/admin/relay/logs', param: false, group: 'admin' },
  { path: '/admin/relay/models', param: false, group: 'admin' },
  { path: '/admin/relay/overview', param: false, group: 'admin' },
  { path: '/admin/relay/peak-pricing', param: false, group: 'admin' },
  { path: '/admin/relay/plugins', param: false, group: 'admin' },
  { path: '/admin/relay/prompt-audit', param: false, group: 'admin' },
  { path: '/admin/relay/tasks', param: false, group: 'admin' },
  { path: '/admin/relay/user-attributes', param: false, group: 'admin' },
  { path: '/admin/resources', param: false, group: 'admin' },
  { path: '/admin/resources/categories', param: false, group: 'admin' },
  { path: '/admin/resources/product-categories', param: false, group: 'admin' },
  { path: '/admin/resources/products', param: false, group: 'admin' },
  { path: '/admin/resources/tags', param: false, group: 'admin' },
  { path: '/admin/revenue-stat', param: false, group: 'admin' },
  { path: '/admin/roles', param: false, group: 'admin' },
  { path: '/admin/roles/auth-user', param: false, group: 'admin' },
  { path: '/admin/roles/select-user', param: false, group: 'admin' },
  { path: '/admin/saas', param: false, group: 'admin' },
  { path: '/admin/saas/:slug', param: true, group: 'admin' },
  { path: '/admin/saas/:slug/backups', param: true, group: 'admin' },
  { path: '/admin/saas/certificates', param: false, group: 'admin' },
  { path: '/admin/saas/metrics', param: false, group: 'admin' },
  { path: '/admin/schedule', param: false, group: 'admin' },
  { path: '/admin/schedule/logs', param: false, group: 'admin' },
  { path: '/admin/search-hot-words', param: false, group: 'admin' },
  { path: '/admin/security/anomalies', param: false, group: 'admin' },
  { path: '/admin/security/ip-reputation', param: false, group: 'admin' },
  { path: '/admin/security/threat-dashboard', param: false, group: 'admin' },
  { path: '/admin/sensitive-word', param: false, group: 'admin' },
  { path: '/admin/sensitive-words', param: false, group: 'admin' },
  { path: '/admin/shop/funds', param: false, group: 'admin' },
  { path: '/admin/shop/payments', param: false, group: 'admin' },
  { path: '/admin/shop/products', param: false, group: 'admin' },
  { path: '/admin/shop/withdrawals', param: false, group: 'admin' },
  { path: '/admin/signin-rule', param: false, group: 'admin' },
  { path: '/admin/site-map', param: false, group: 'admin' },
  { path: '/admin/skill-batch', param: false, group: 'admin' },
  { path: '/admin/skill-categories', param: false, group: 'admin' },
  { path: '/admin/skill-market', param: false, group: 'admin' },
  { path: '/admin/skill-stats', param: false, group: 'admin' },
  { path: '/admin/skill-versions', param: false, group: 'admin' },
  { path: '/admin/skills', param: false, group: 'admin' },
  { path: '/admin/sms', param: false, group: 'admin' },
  { path: '/admin/sms-receive', param: false, group: 'admin' },
  { path: '/admin/sms/operations', param: false, group: 'admin' },
  { path: '/admin/social-insurance', param: false, group: 'admin' },
  { path: '/admin/statistics', param: false, group: 'admin' },
  { path: '/admin/system/login-logs', param: false, group: 'admin' },
  { path: '/admin/system/monitor', param: false, group: 'admin' },
  { path: '/admin/system/operation-logs', param: false, group: 'admin' },
  { path: '/admin/system/tasks', param: false, group: 'admin' },
  { path: '/admin/system/tasks/log', param: false, group: 'admin' },
  { path: '/admin/tags', param: false, group: 'admin' },
  { path: '/admin/task-developer', param: false, group: 'admin' },
  { path: '/admin/tax', param: false, group: 'admin' },
  { path: '/admin/theme', param: false, group: 'admin' },
  { path: '/admin/theme/assets', param: false, group: 'admin' },
  { path: '/admin/theme/colors', param: false, group: 'admin' },
  { path: '/admin/theme/create', param: false, group: 'admin' },
  { path: '/admin/theme/dark-mode', param: false, group: 'admin' },
  { path: '/admin/theme/edit/:id', param: true, group: 'admin' },
  { path: '/admin/theme/export', param: false, group: 'admin' },
  { path: '/admin/theme/fonts', param: false, group: 'admin' },
  { path: '/admin/theme/presets', param: false, group: 'admin' },
  { path: '/admin/ticket', param: false, group: 'admin' },
  { path: '/admin/ticket-reply', param: false, group: 'admin' },
  { path: '/admin/tool/gen', param: false, group: 'admin' },
  { path: '/admin/topup-config', param: false, group: 'admin' },
  { path: '/admin/unauthorized', param: false, group: 'admin' },
  { path: '/admin/user-agent-assets', param: false, group: 'admin' },
  { path: '/admin/user-agent-audio', param: false, group: 'admin' },
  { path: '/admin/user-agent-context', param: false, group: 'admin' },
  { path: '/admin/user-agent-image', param: false, group: 'admin' },
  { path: '/admin/user-margin', param: false, group: 'admin' },
  { path: '/admin/user-stat', param: false, group: 'admin' },
  { path: '/admin/users', param: false, group: 'admin' },
  { path: '/admin/video-logs', param: false, group: 'admin' },
  { path: '/admin/vip-enterprise-leads', param: false, group: 'admin' },
  { path: '/admin/vip-funnel', param: false, group: 'admin' },
  { path: '/admin/visit-tracking', param: false, group: 'admin' },
  { path: '/admin/visit-trend', param: false, group: 'admin' },
  { path: '/admin/wallet', param: false, group: 'admin' },
  { path: '/admin/wechat-hub', param: false, group: 'admin' },
  { path: '/admin/withdrawal', param: false, group: 'admin' },
  { path: '/admin/workflows', param: false, group: 'admin' },
  { path: '/admin/zhs', param: false, group: 'admin' },
  { path: '/admin/zhs-activity', param: false, group: 'admin' },
  { path: '/admin/zhs-agent', param: false, group: 'admin' },
  { path: '/admin/zhs-user', param: false, group: 'admin' },
  { path: '/agent-canvas', param: false, group: 'agent-canvas' },
  { path: '/agent-kanban', param: false, group: 'agent-kanban' },
  { path: '/agent-plan', param: false, group: 'agent-plan' },
  { path: '/agent-plan/progress', param: false, group: 'agent-plan' },
  { path: '/agent-runtime', param: false, group: 'agent-runtime' },
  { path: '/agent-step-recorder', param: false, group: 'agent-step-recorder' },
  { path: '/agent-teams', param: false, group: 'agent-teams' },
  { path: '/agent-timeline', param: false, group: 'agent-timeline' },
  { path: '/agent-workbench', param: false, group: 'agent-workbench' },
  { path: '/agents', param: false, group: 'agents' },
  { path: '/agents/:id', param: true, group: 'agents' },
  { path: '/agents/categories', param: false, group: 'agents' },
  { path: '/agents/categories/:id', param: true, group: 'agents' },
  { path: '/agents/create', param: false, group: 'agents' },
  { path: '/agents/edit/:id', param: true, group: 'agents' },
  { path: '/agents/featured', param: false, group: 'agents' },
  { path: '/agents/my', param: false, group: 'agents' },
  { path: '/agents/stats', param: false, group: 'agents' },
  { path: '/agreement', param: false, group: 'agreement' },
  { path: '/agreement/:type', param: true, group: 'agreement' },
  { path: '/ai-career', param: false, group: 'ai-career' },
  { path: '/ai-generation', param: false, group: 'ai-generation' },
  { path: '/ai-generation/video-tasks', param: false, group: 'ai-generation' },
  { path: '/ai-news', param: false, group: 'ai-news' },
  { path: '/ai-skills', param: false, group: 'ai-skills' },
  { path: '/ai-skills/:id', param: true, group: 'ai-skills' },
  { path: '/ai-world', param: false, group: 'ai-world' },
  { path: '/ai-world/:id', param: true, group: 'ai-world' },
  { path: '/ai-world/create', param: false, group: 'ai-world' },
  { path: '/ai-world/edit/:id', param: true, group: 'ai-world' },
  { path: '/ai-world/favorites', param: false, group: 'ai-world' },
  { path: '/ai-world/history', param: false, group: 'ai-world' },
  { path: '/ai-world/share/:id', param: true, group: 'ai-world' },
  { path: '/all', param: false, group: 'all' },
  { path: '/announcements', param: false, group: 'announcements' },
  { path: '/announcements/:id', param: true, group: 'announcements' },
  { path: '/api-test', param: false, group: 'api-test' },
  { path: '/app-permissions', param: false, group: 'app-permissions' },
  { path: '/app-square', param: false, group: 'app-square' },
  { path: '/app-square/authors/:userId', param: true, group: 'app-square' },
  { path: '/apple/callback', param: false, group: 'apple' },
  { path: '/apps', param: false, group: 'apps' },
  { path: '/apps/:appId/:[...pagePath]', param: true, group: 'apps' },
  { path: '/apps/:appId/data/:collectionKey', param: true, group: 'apps' },
  { path: '/apps/:appId/settings', param: true, group: 'apps' },
  { path: '/article', param: false, group: 'article' },
  { path: '/articles', param: false, group: 'articles' },
  { path: '/articles/:id', param: true, group: 'articles' },
  { path: '/articles/edit', param: false, group: 'articles' },
  { path: '/articles/hot', param: false, group: 'articles' },
  { path: '/artifacts', param: false, group: 'artifacts' },
  { path: '/ask', param: false, group: 'ask' },
  { path: '/asks', param: false, group: 'asks' },
  { path: '/asks/:id', param: true, group: 'asks' },
  { path: '/asks/edit', param: false, group: 'asks' },
  { path: '/asks/edit/:id', param: true, group: 'asks' },
  { path: '/assets', param: false, group: 'assets' },
  { path: '/automations', param: false, group: 'automations' },
  { path: '/available-channels', param: false, group: 'available-channels' },
  { path: '/bi-dashboard', param: false, group: 'bi-dashboard' },
  { path: '/blog', param: false, group: 'blog' },
  { path: '/blog/:slug', param: true, group: 'blog' },
  { path: '/boot-status', param: false, group: 'boot-status' },
  { path: '/browser-pip', param: false, group: 'browser-pip' },
  { path: '/business-card', param: false, group: 'business-card' },
  { path: '/business-card/edit', param: false, group: 'business-card' },
  { path: '/business-card/favorites', param: false, group: 'business-card' },
  { path: '/business-card/share/:id', param: true, group: 'business-card' },
  { path: '/business-license', param: false, group: 'business-license' },
  { path: '/callback', param: false, group: 'callback' },
  { path: '/capabilities', param: false, group: 'capabilities' },
  { path: '/capability-apps/:id', param: true, group: 'capability-apps' },
  { path: '/capability-market', param: false, group: 'capability-market' },
  { path: '/carte', param: false, group: 'carte' },
  { path: '/certificate', param: false, group: 'certificate' },
  { path: '/certificate/:id', param: true, group: 'certificate' },
  { path: '/certificate/download', param: false, group: 'certificate' },
  { path: '/certificate/verify', param: false, group: 'certificate' },
  { path: '/channel-status', param: false, group: 'channel-status' },
  { path: '/chat', param: false, group: 'chat' },
  { path: '/chat/favorites', param: false, group: 'chat' },
  { path: '/chat/history', param: false, group: 'chat' },
  { path: '/chat/settings', param: false, group: 'chat' },
  { path: '/chat/share/:id', param: true, group: 'chat' },
  { path: '/chat/templates', param: false, group: 'chat' },
  { path: '/chat/workbench', param: false, group: 'chat' },
  { path: '/checkin', param: false, group: 'checkin' },
  { path: '/circles', param: false, group: 'circles' },
  { path: '/circles/:id', param: true, group: 'circles' },
  { path: '/circles/post', param: false, group: 'circles' },
  { path: '/cloud-agent', param: false, group: 'cloud-agent' },
  { path: '/cloud-run', param: false, group: 'cloud-run' },
  { path: '/comments', param: false, group: 'comments' },
  { path: '/commission/plan', param: false, group: 'commission' },
  { path: '/community', param: false, group: 'community' },
  { path: '/company', param: false, group: 'company' },
  { path: '/company-float', param: false, group: 'company-float' },
  { path: '/company/capabilities', param: false, group: 'company' },
  { path: '/company/departments/:dept', param: true, group: 'company' },
  { path: '/compare', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-autogen', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-bolt-new', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-claude-code', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-copilot-studio', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-crewai', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-cursor', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-deepseek-platform', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-devin', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-dify', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-doubao', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-ernie', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-fastgpt', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-flowise', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-github-copilot', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-kimi-platform', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-langchain', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-llamaindex', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-lovable', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-make', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-manus', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-minimax', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-openai-agent', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-qwen-platform', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-relevance-ai', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-replit-agent', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-spark', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-stack-ai', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-typebot', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-v0-dev', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-voiceflow', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-windsurf', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-wordware', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-zapier-ai', param: false, group: 'compare' },
  { path: '/compare/ihui-vs-zhipu', param: false, group: 'compare' },
  { path: '/computer-use', param: false, group: 'computer-use' },
  { path: '/connectors', param: false, group: 'connectors' },
  { path: '/contact', param: false, group: 'contact' },
  { path: '/context', param: false, group: 'context' },
  { path: '/context-compaction', param: false, group: 'context-compaction' },
  { path: '/context/compression', param: false, group: 'context' },
  { path: '/context/mentions', param: false, group: 'context' },
  { path: '/context/visualization', param: false, group: 'context' },
  { path: '/cost-dashboard', param: false, group: 'cost-dashboard' },
  { path: '/dashboard', param: false, group: 'dashboard' },
  { path: '/deep-research', param: false, group: 'deep-research' },
  { path: '/design', param: false, group: 'design' },
  { path: '/design-system', param: false, group: 'design-system' },
  { path: '/developer', param: false, group: 'developer' },
  { path: '/developer/api-docs', param: false, group: 'developer' },
  { path: '/developer/billing', param: false, group: 'developer' },
  { path: '/developer/capabilities', param: false, group: 'developer' },
  { path: '/developer/conversations', param: false, group: 'developer' },
  { path: '/developer/enterprise', param: false, group: 'developer' },
  { path: '/developer/error-codes', param: false, group: 'developer' },
  { path: '/developer/ide', param: false, group: 'developer' },
  { path: '/developer/keys', param: false, group: 'developer' },
  { path: '/developer/limits', param: false, group: 'developer' },
  { path: '/developer/logs', param: false, group: 'developer' },
  { path: '/developer/notifications', param: false, group: 'developer' },
  { path: '/developer/pricing', param: false, group: 'developer' },
  { path: '/developer/relay', param: false, group: 'developer' },
  { path: '/developer/relay/benefits', param: false, group: 'developer' },
  { path: '/developer/relay/keys', param: false, group: 'developer' },
  { path: '/developer/relay/subscriptions', param: false, group: 'developer' },
  { path: '/developer/relay/usage', param: false, group: 'developer' },
  { path: '/developer/sandbox', param: false, group: 'developer' },
  { path: '/developer/settings', param: false, group: 'developer' },
  { path: '/developer/subscription', param: false, group: 'developer' },
  { path: '/developer/team', param: false, group: 'developer' },
  { path: '/developer/versions', param: false, group: 'developer' },
  { path: '/developer/webhooks', param: false, group: 'developer' },
  { path: '/developers', param: false, group: 'developers' },
  { path: '/distribution', param: false, group: 'distribution' },
  { path: '/distribution/commission', param: false, group: 'distribution' },
  { path: '/distribution/company', param: false, group: 'distribution' },
  { path: '/distribution/orders', param: false, group: 'distribution' },
  { path: '/distribution/referrer', param: false, group: 'distribution' },
  { path: '/distribution/team', param: false, group: 'distribution' },
  { path: '/distribution/team/:id', param: true, group: 'distribution' },
  { path: '/distribution/token', param: false, group: 'distribution' },
  { path: '/distribution/withdraw', param: false, group: 'distribution' },
  { path: '/distribution/withdraw/records', param: false, group: 'distribution' },
  { path: '/docs', param: false, group: 'docs' },
  { path: '/docs/:slug', param: true, group: 'docs' },
  { path: '/docs/agent', param: false, group: 'docs' },
  { path: '/docs/api', param: false, group: 'docs' },
  { path: '/docs/manual', param: false, group: 'docs' },
  { path: '/docs/manual/account', param: false, group: 'docs' },
  { path: '/docs/manual/agent', param: false, group: 'docs' },
  { path: '/docs/manual/ai-chat', param: false, group: 'docs' },
  { path: '/docs/manual/billing', param: false, group: 'docs' },
  { path: '/docs/manual/developer-access', param: false, group: 'docs' },
  { path: '/docs/manual/faq', param: false, group: 'docs' },
  { path: '/docs/manual/getting-started', param: false, group: 'docs' },
  { path: '/docs/manual/knowledge-base', param: false, group: 'docs' },
  { path: '/docs/mcp', param: false, group: 'docs' },
  { path: '/docs/models', param: false, group: 'docs' },
  { path: '/docs/quickstart', param: false, group: 'docs' },
  { path: '/docs/rag', param: false, group: 'docs' },
  { path: '/docs/self-host', param: false, group: 'docs' },
  { path: '/docs/team', param: false, group: 'docs' },
  { path: '/docs/workflow', param: false, group: 'docs' },
  { path: '/domains/admin', param: false, group: 'domains' },
  { path: '/domains/ai', param: false, group: 'domains' },
  { path: '/domains/content', param: false, group: 'domains' },
  { path: '/domains/developer', param: false, group: 'domains' },
  { path: '/domains/edu', param: false, group: 'domains' },
  { path: '/domains/hr', param: false, group: 'domains' },
  { path: '/domains/personal', param: false, group: 'domains' },
  { path: '/domains/trade', param: false, group: 'domains' },
  { path: '/download', param: false, group: 'download' },
  { path: '/download/:platform', param: true, group: 'download' },
  { path: '/drama', param: false, group: 'drama' },
  { path: '/e2e-harness/markdown-stream', param: false, group: 'e2e-harness' },
  { path: '/earnings', param: false, group: 'earnings' },
  { path: '/ecosystem', param: false, group: 'ecosystem' },
  { path: '/ecosystem/connectors/:key', param: true, group: 'ecosystem' },
  { path: '/ecosystem/expert-packs', param: false, group: 'ecosystem' },
  { path: '/ecosystem/expert-packs/:slug', param: true, group: 'ecosystem' },
  { path: '/edu', param: false, group: 'edu' },
  { path: '/edu-ai', param: false, group: 'edu-ai' },
  { path: '/edu-ai/aigc-tools', param: false, group: 'edu-ai' },
  { path: '/edu-ai/certification', param: false, group: 'edu-ai' },
  { path: '/edu-ai/courses', param: false, group: 'edu-ai' },
  { path: '/edu-ai/map', param: false, group: 'edu-ai' },
  { path: '/edu-ai/marking', param: false, group: 'edu-ai' },
  { path: '/edu-ai/outbound', param: false, group: 'edu-ai' },
  { path: '/edu-ai/policy', param: false, group: 'edu-ai' },
  { path: '/edu-ai/tbox', param: false, group: 'edu-ai' },
  { path: '/edu-ai/video-compose', param: false, group: 'edu-ai' },
  { path: '/edu-ai/voice', param: false, group: 'edu-ai' },
  { path: '/edu-points', param: false, group: 'edu-points' },
  { path: '/edu/attendance', param: false, group: 'edu' },
  { path: '/edu/certificates', param: false, group: 'edu' },
  { path: '/edu/certificates/:id', param: true, group: 'edu' },
  { path: '/edu/courses', param: false, group: 'edu' },
  { path: '/edu/courses/:id', param: true, group: 'edu' },
  { path: '/edu/courses/:id/learn', param: true, group: 'edu' },
  { path: '/edu/dashboard', param: false, group: 'edu' },
  { path: '/edu/edu-management/attendance', param: false, group: 'edu' },
  { path: '/edu/edu-management/enrollment', param: false, group: 'edu' },
  { path: '/edu/edu-management/finance', param: false, group: 'edu' },
  { path: '/edu/edu-management/grades', param: false, group: 'edu' },
  { path: '/edu/edu-management/grades/trend/:studentId', param: true, group: 'edu' },
  { path: '/edu/edu-management/history', param: false, group: 'edu' },
  { path: '/edu/edu-management/homework', param: false, group: 'edu' },
  { path: '/edu/edu-management/meal', param: false, group: 'edu' },
  { path: '/edu/edu-management/procurement', param: false, group: 'edu' },
  { path: '/edu/edu-management/schedule', param: false, group: 'edu' },
  { path: '/edu/edu-management/scheduling', param: false, group: 'edu' },
  { path: '/edu/edu-management/study-plan', param: false, group: 'edu' },
  { path: '/edu/exam', param: false, group: 'edu' },
  { path: '/edu/exam/:id', param: true, group: 'edu' },
  { path: '/edu/exam/:id/result', param: true, group: 'edu' },
  { path: '/edu/notes', param: false, group: 'edu' },
  { path: '/edu/parent', param: false, group: 'edu' },
  { path: '/edu/parent/bind', param: false, group: 'edu' },
  { path: '/edu/parent/children/:childId/attendance', param: true, group: 'edu' },
  { path: '/edu/parent/children/:childId/courses', param: true, group: 'edu' },
  { path: '/edu/parent/children/:childId/grades', param: true, group: 'edu' },
  { path: '/edu/parent/children/:childId/meals', param: true, group: 'edu' },
  { path: '/edu/parent/children/:childId/study-plans', param: true, group: 'edu' },
  { path: '/edu/progress', param: false, group: 'edu' },
  { path: '/edu/qa', param: false, group: 'edu' },
  { path: '/edu/schedule', param: false, group: 'edu' },
  { path: '/edu/shop', param: false, group: 'edu' },
  { path: '/en', param: false, group: 'en' },
  { path: '/en/agents', param: false, group: 'en' },
  { path: '/en/docs', param: false, group: 'en' },
  { path: '/en/models', param: false, group: 'en' },
  { path: '/en/pricing', param: false, group: 'en' },
  { path: '/en/use-cases/ai-design', param: false, group: 'en' },
  { path: '/en/use-cases/ai-edu', param: false, group: 'en' },
  { path: '/en/use-cases/ai-marketing', param: false, group: 'en' },
  { path: '/en/use-cases/ai-research', param: false, group: 'en' },
  { path: '/en/use-cases/ai-translation', param: false, group: 'en' },
  { path: '/enterprise', param: false, group: 'enterprise' },
  { path: '/enterprise/inquiry', param: false, group: 'enterprise' },
  { path: '/exam', param: false, group: 'exam' },
  { path: '/exam/:id', param: true, group: 'exam' },
  { path: '/exam/:id/result', param: true, group: 'exam' },
  { path: '/exam/wrong-questions', param: false, group: 'exam' },
  { path: '/faq', param: false, group: 'faq' },
  { path: '/favorites', param: false, group: 'favorites' },
  { path: '/feature-center', param: false, group: 'feature-center' },
  { path: '/feature-center/agents', param: false, group: 'feature-center' },
  { path: '/feature-center/apis', param: false, group: 'feature-center' },
  { path: '/feature-center/documents', param: false, group: 'feature-center' },
  { path: '/feature-center/models', param: false, group: 'feature-center' },
  { path: '/feature-center/sdks', param: false, group: 'feature-center' },
  { path: '/feedback', param: false, group: 'feedback' },
  { path: '/feedback/:id', param: true, group: 'feedback' },
  { path: '/figma-import', param: false, group: 'figma-import' },
  { path: '/finance-ai', param: false, group: 'finance-ai' },
  { path: '/following', param: false, group: 'following' },
  { path: '/forbidden', param: false, group: 'forbidden' },
  { path: '/forge', param: false, group: 'forge' },
  { path: '/forgot-password', param: false, group: 'forgot-password' },
  { path: '/free-ai', param: false, group: 'free-ai' },
  { path: '/fund-data', param: false, group: 'fund-data' },
  { path: '/gen-ui-audit-verify', param: false, group: 'gen-ui-audit-verify' },
  { path: '/google/callback', param: false, group: 'google' },
  { path: '/groups', param: false, group: 'groups' },
  { path: '/help', param: false, group: 'help' },
  { path: '/help/:slug', param: true, group: 'help' },
  { path: '/home', param: false, group: 'home' },
  { path: '/hooks', param: false, group: 'hooks' },
  { path: '/hr/my-attendance', param: false, group: 'hr' },
  { path: '/hr/my-expense', param: false, group: 'hr' },
  { path: '/hr/my-leave', param: false, group: 'hr' },
  { path: '/hr/my-payroll', param: false, group: 'hr' },
  { path: '/hr/my-perf', param: false, group: 'hr' },
  { path: '/hr/my-training', param: false, group: 'hr' },
  { path: '/image-gen', param: false, group: 'image-gen' },
  { path: '/image-gen/favorites', param: false, group: 'image-gen' },
  { path: '/image-gen/gallery', param: false, group: 'image-gen' },
  { path: '/image-gen/history', param: false, group: 'image-gen' },
  { path: '/image-gen/templates', param: false, group: 'image-gen' },
  { path: '/invitations', param: false, group: 'invitations' },
  { path: '/invoices', param: false, group: 'invoices' },
  { path: '/ja/use-cases/ai-design', param: false, group: 'ja' },
  { path: '/ja/use-cases/ai-edu', param: false, group: 'ja' },
  { path: '/ja/use-cases/ai-marketing', param: false, group: 'ja' },
  { path: '/ja/use-cases/ai-research', param: false, group: 'ja' },
  { path: '/ja/use-cases/ai-translation', param: false, group: 'ja' },
  { path: '/knowledge', param: false, group: 'knowledge' },
  { path: '/knowledge-base', param: false, group: 'knowledge-base' },
  { path: '/knowledge-base/:id', param: true, group: 'knowledge-base' },
  { path: '/knowledge-base/edit', param: false, group: 'knowledge-base' },
  { path: '/knowledge-base/edit/:id', param: true, group: 'knowledge-base' },
  { path: '/knowledge-base/search', param: false, group: 'knowledge-base' },
  { path: '/knowledge-cards', param: false, group: 'knowledge-cards' },
  { path: '/knowledge-graph', param: false, group: 'knowledge-graph' },
  { path: '/knowledge-planet', param: false, group: 'knowledge-planet' },
  { path: '/knowledge-rag', param: false, group: 'knowledge-rag' },
  { path: '/knowledge-rag/:id', param: true, group: 'knowledge-rag' },
  { path: '/knowledge-rag/:id/chunks', param: true, group: 'knowledge-rag' },
  { path: '/knowledge-rag/manage', param: false, group: 'knowledge-rag' },
  { path: '/ko/use-cases/ai-design', param: false, group: 'ko' },
  { path: '/ko/use-cases/ai-edu', param: false, group: 'ko' },
  { path: '/ko/use-cases/ai-marketing', param: false, group: 'ko' },
  { path: '/ko/use-cases/ai-research', param: false, group: 'ko' },
  { path: '/ko/use-cases/ai-translation', param: false, group: 'ko' },
  { path: '/learn', param: false, group: 'learn' },
  { path: '/learn/:id', param: true, group: 'learn' },
  { path: '/learn/:id/homework', param: true, group: 'learn' },
  { path: '/learn/:id/rate', param: true, group: 'learn' },
  { path: '/learn/buyconfirm', param: false, group: 'learn' },
  { path: '/learn/map', param: false, group: 'learn' },
  { path: '/learn/payment/confirm', param: false, group: 'learn' },
  { path: '/learn/review', param: false, group: 'learn' },
  { path: '/learn/topic', param: false, group: 'learn' },
  { path: '/learn/topic/:id', param: true, group: 'learn' },
  { path: '/lecturers', param: false, group: 'lecturers' },
  { path: '/lecturers/:id', param: true, group: 'lecturers' },
  { path: '/legal/service-specific-terms', param: false, group: 'legal' },
  { path: '/legal/supported-regions', param: false, group: 'legal' },
  { path: '/legal/terms', param: false, group: 'legal' },
  { path: '/legal/usage-policy', param: false, group: 'legal' },
  { path: '/letters', param: false, group: 'letters' },
  { path: '/live', param: false, group: 'live' },
  { path: '/live/:id', param: true, group: 'live' },
  { path: '/live/:id/play', param: true, group: 'live' },
  { path: '/live/host', param: false, group: 'live' },
  { path: '/login', param: false, group: 'login' },
  { path: '/m/master', param: false, group: 'm' },
  { path: '/master', param: false, group: 'master' },
  { path: '/master-float', param: false, group: 'master-float' },
  { path: '/master/agents', param: false, group: 'master' },
  { path: '/master/approvals', param: false, group: 'master' },
  { path: '/master/tasks', param: false, group: 'master' },
  { path: '/mcp-projects', param: false, group: 'mcp-projects' },
  { path: '/mcp-store', param: false, group: 'mcp-store' },
  { path: '/media-tasks', param: false, group: 'media-tasks' },
  { path: '/member', param: false, group: 'member' },
  { path: '/member/addresses', param: false, group: 'member' },
  { path: '/member/benefits', param: false, group: 'member' },
  { path: '/member/coupons', param: false, group: 'member' },
  { path: '/member/dashboard', param: false, group: 'member' },
  { path: '/member/exam/record', param: false, group: 'member' },
  { path: '/member/exam/sign-up', param: false, group: 'member' },
  { path: '/member/favorites', param: false, group: 'member' },
  { path: '/member/feedback', param: false, group: 'member' },
  { path: '/member/help', param: false, group: 'member' },
  { path: '/member/history', param: false, group: 'member' },
  { path: '/member/settings', param: false, group: 'member' },
  { path: '/members', param: false, group: 'members' },
  { path: '/memory', param: false, group: 'memory' },
  { path: '/memory-manager', param: false, group: 'memory-manager' },
  { path: '/memory/:id', param: true, group: 'memory' },
  { path: '/memory/new', param: false, group: 'memory' },
  { path: '/memory/scope/:scope', param: true, group: 'memory' },
  { path: '/messages', param: false, group: 'messages' },
  { path: '/messages/:type', param: true, group: 'messages' },
  { path: '/mobile-dashboard', param: false, group: 'mobile-dashboard' },
  { path: '/models', param: false, group: 'models' },
  { path: '/models-pricing', param: false, group: 'models-pricing' },
  { path: '/models/api-docs', param: false, group: 'models' },
  { path: '/models/billing', param: false, group: 'models' },
  { path: '/models/channels', param: false, group: 'models' },
  { path: '/models/chats', param: false, group: 'models' },
  { path: '/models/contact', param: false, group: 'models' },
  { path: '/models/eval', param: false, group: 'models' },
  { path: '/models/groups', param: false, group: 'models' },
  { path: '/models/keys', param: false, group: 'models' },
  { path: '/models/logs', param: false, group: 'models' },
  { path: '/models/openclaw', param: false, group: 'models' },
  { path: '/models/overview', param: false, group: 'models' },
  { path: '/models/prompts', param: false, group: 'models' },
  { path: '/models/redeem', param: false, group: 'models' },
  { path: '/models/referral', param: false, group: 'models' },
  { path: '/models/skills', param: false, group: 'models' },
  { path: '/models/trajectory', param: false, group: 'models' },
  { path: '/models/usage', param: false, group: 'models' },
  { path: '/models/users', param: false, group: 'models' },
  { path: '/news', param: false, group: 'news' },
  { path: '/news/:id', param: true, group: 'news' },
  { path: '/news/category/:id', param: true, group: 'news' },
  { path: '/newsletter', param: false, group: 'newsletter' },
  { path: '/notifications', param: false, group: 'notifications' },
  { path: '/oauth/authorize', param: false, group: 'oauth' },
  { path: '/oauth/my-authorized', param: false, group: 'oauth' },
  { path: '/oauth/platform', param: false, group: 'oauth' },
  { path: '/onboarding', param: false, group: 'onboarding' },
  { path: '/openclaw', param: false, group: 'openclaw' },
  { path: '/orchestration', param: false, group: 'orchestration' },
  { path: '/orders', param: false, group: 'orders' },
  { path: '/orders/:id', param: true, group: 'orders' },
  { path: '/p/:artifactId', param: true, group: 'p' },
  { path: '/patrol', param: false, group: 'patrol' },
  { path: '/payment', param: false, group: 'payment' },
  { path: '/payment/checkout', param: false, group: 'payment' },
  { path: '/personas', param: false, group: 'personas' },
  { path: '/plan', param: false, group: 'plan' },
  { path: '/plan/:id', param: true, group: 'plan' },
  { path: '/plan/new', param: false, group: 'plan' },
  { path: '/play-beta', param: false, group: 'play-beta' },
  { path: '/playground', param: false, group: 'playground' },
  { path: '/plaza', param: false, group: 'plaza' },
  { path: '/plaza/:id', param: true, group: 'plaza' },
  { path: '/plaza/new', param: false, group: 'plaza' },
  { path: '/plugins', param: false, group: 'plugins' },
  { path: '/points', param: false, group: 'points' },
  { path: '/points/mall', param: false, group: 'points' },
  { path: '/points/sign-in', param: false, group: 'points' },
  { path: '/points/tasks', param: false, group: 'points' },
  { path: '/pricing', param: false, group: 'pricing' },
  { path: '/products', param: false, group: 'products' },
  { path: '/publish', param: false, group: 'publish' },
  { path: '/publish/account-pool', param: false, group: 'publish' },
  { path: '/publish/accounts', param: false, group: 'publish' },
  { path: '/publish/ai-draft', param: false, group: 'publish' },
  { path: '/publish/analytics', param: false, group: 'publish' },
  { path: '/publish/calendar', param: false, group: 'publish' },
  { path: '/publish/history', param: false, group: 'publish' },
  { path: '/publish/monitor', param: false, group: 'publish' },
  { path: '/publish/new', param: false, group: 'publish' },
  { path: '/publish/workspace', param: false, group: 'publish' },
  { path: '/purchase', param: false, group: 'purchase' },
  { path: '/qoder-reset', param: false, group: 'qoder-reset' },
  { path: '/ranking', param: false, group: 'ranking' },
  { path: '/rea-capabilities', param: false, group: 'rea-capabilities' },
  { path: '/recruitment', param: false, group: 'recruitment' },
  { path: '/recruitment/:id', param: true, group: 'recruitment' },
  { path: '/refund', param: false, group: 'refund' },
  { path: '/refund/:id', param: true, group: 'refund' },
  { path: '/registry', param: false, group: 'registry' },
  { path: '/remote', param: false, group: 'remote' },
  { path: '/remote-terminal', param: false, group: 'remote-terminal' },
  { path: '/repo-wiki', param: false, group: 'repo-wiki' },
  { path: '/resources', param: false, group: 'resources' },
  { path: '/resources/:id', param: true, group: 'resources' },
  { path: '/resources/affiliates', param: false, group: 'resources' },
  { path: '/resources/edit', param: false, group: 'resources' },
  { path: '/rules', param: false, group: 'rules' },
  { path: '/s/:code/:[...pagePath]', param: true, group: 's' },
  { path: '/sag2', param: false, group: 'sag2' },
  { path: '/schedule', param: false, group: 'schedule' },
  { path: '/search', param: false, group: 'search' },
  { path: '/search/history', param: false, group: 'search' },
  { path: '/security-audit', param: false, group: 'security-audit' },
  { path: '/self-healing', param: false, group: 'self-healing' },
  { path: '/self-media/automation', param: false, group: 'self-media' },
  { path: '/self-media/koubo', param: false, group: 'self-media' },
  { path: '/self-media/wechat', param: false, group: 'self-media' },
  { path: '/services', param: false, group: 'services' },
  { path: '/settings', param: false, group: 'settings' },
  { path: '/settings/account-deletion', param: false, group: 'settings' },
  { path: '/settings/activity', param: false, group: 'settings' },
  { path: '/settings/agent-security', param: false, group: 'settings' },
  { path: '/settings/api-keys', param: false, group: 'settings' },
  { path: '/settings/appearance', param: false, group: 'settings' },
  { path: '/settings/authorizations', param: false, group: 'settings' },
  { path: '/settings/billing', param: false, group: 'settings' },
  { path: '/settings/connected-accounts', param: false, group: 'settings' },
  { path: '/settings/dashboard', param: false, group: 'settings' },
  { path: '/settings/data-export', param: false, group: 'settings' },
  { path: '/settings/data-rights', param: false, group: 'settings' },
  { path: '/settings/devices', param: false, group: 'settings' },
  { path: '/settings/gateway', param: false, group: 'settings' },
  { path: '/settings/icp-record', param: false, group: 'settings' },
  { path: '/settings/import', param: false, group: 'settings' },
  { path: '/settings/llm', param: false, group: 'settings' },
  { path: '/settings/login-security', param: false, group: 'settings' },
  { path: '/settings/model-record', param: false, group: 'settings' },
  { path: '/settings/notifications', param: false, group: 'settings' },
  { path: '/settings/preferences', param: false, group: 'settings' },
  { path: '/settings/privacy', param: false, group: 'settings' },
  { path: '/settings/security-log', param: false, group: 'settings' },
  { path: '/settings/tenant-apps', param: false, group: 'settings' },
  { path: '/settings/usage', param: false, group: 'settings' },
  { path: '/share', param: false, group: 'share' },
  { path: '/share/:code', param: true, group: 'share' },
  { path: '/shared-pilot', param: false, group: 'shared-pilot' },
  { path: '/skills', param: false, group: 'skills' },
  { path: '/skills-market', param: false, group: 'skills-market' },
  { path: '/skills-market/:id', param: true, group: 'skills-market' },
  { path: '/skills-market/earnings', param: false, group: 'skills-market' },
  { path: '/skills-market/purchases', param: false, group: 'skills-market' },
  { path: '/skills/market', param: false, group: 'skills' },
  { path: '/spec', param: false, group: 'spec' },
  { path: '/spec/:id', param: true, group: 'spec' },
  { path: '/spec/generate', param: false, group: 'spec' },
  { path: '/spec/templates', param: false, group: 'spec' },
  { path: '/sponsor', param: false, group: 'sponsor' },
  { path: '/start', param: false, group: 'start' },
  { path: '/status', param: false, group: 'status' },
  { path: '/stock', param: false, group: 'stock' },
  { path: '/student', param: false, group: 'student' },
  { path: '/student/certificates', param: false, group: 'student' },
  { path: '/student/my-articles', param: false, group: 'student' },
  { path: '/student/my-asks', param: false, group: 'student' },
  { path: '/student/my-circles', param: false, group: 'student' },
  { path: '/student/my-comments', param: false, group: 'student' },
  { path: '/student/my-lessons', param: false, group: 'student' },
  { path: '/student/my-resources', param: false, group: 'student' },
  { path: '/student/notes', param: false, group: 'student' },
  { path: '/student/offline-records', param: false, group: 'student' },
  { path: '/student/papers', param: false, group: 'student' },
  { path: '/student/wrong-book', param: false, group: 'student' },
  { path: '/subagents', param: false, group: 'subagents' },
  { path: '/subagents/detail', param: false, group: 'subagents' },
  { path: '/subagents/dispatch', param: false, group: 'subagents' },
  { path: '/subagents/topology', param: false, group: 'subagents' },
  { path: '/subscriptions', param: false, group: 'subscriptions' },
  { path: '/super-agent', param: false, group: 'super-agent' },
  { path: '/support', param: false, group: 'support' },
  { path: '/tags', param: false, group: 'tags' },
  { path: '/tags/:slug', param: true, group: 'tags' },
  { path: '/task-receiver', param: false, group: 'task-receiver' },
  { path: '/team-knowledge', param: false, group: 'team-knowledge' },
  { path: '/team-memory', param: false, group: 'team-memory' },
  { path: '/teams', param: false, group: 'teams' },
  { path: '/teams/:id', param: true, group: 'teams' },
  { path: '/token-value', param: false, group: 'token-value' },
  { path: '/tools', param: false, group: 'tools' },
  { path: '/tools/exchange-rates', param: false, group: 'tools' },
  { path: '/tools/pdf', param: false, group: 'tools' },
  { path: '/tools/pdf/convert', param: false, group: 'tools' },
  { path: '/tools/pdf/merge', param: false, group: 'tools' },
  { path: '/tools/pdf/split', param: false, group: 'tools' },
  { path: '/tools/pdf/watermark', param: false, group: 'tools' },
  { path: '/tools/voice-stt', param: false, group: 'tools' },
  { path: '/topics', param: false, group: 'topics' },
  { path: '/traders', param: false, group: 'traders' },
  { path: '/use-cases', param: false, group: 'use-cases' },
  { path: '/use-cases/ai-design', param: false, group: 'use-cases' },
  { path: '/use-cases/ai-edu', param: false, group: 'use-cases' },
  { path: '/use-cases/ai-marketing', param: false, group: 'use-cases' },
  { path: '/use-cases/ai-research', param: false, group: 'use-cases' },
  { path: '/use-cases/ai-translation', param: false, group: 'use-cases' },
  { path: '/use-cases/code-assistant', param: false, group: 'use-cases' },
  { path: '/use-cases/content-generation', param: false, group: 'use-cases' },
  { path: '/use-cases/customer-support', param: false, group: 'use-cases' },
  { path: '/use-cases/data-analysis', param: false, group: 'use-cases' },
  { path: '/use-cases/hr-recruiting', param: false, group: 'use-cases' },
  { path: '/use-cases/it-ops', param: false, group: 'use-cases' },
  { path: '/use-cases/knowledge-base', param: false, group: 'use-cases' },
  { path: '/use-cases/market-analysis', param: false, group: 'use-cases' },
  { path: '/use-cases/product-analysis', param: false, group: 'use-cases' },
  { path: '/use-cases/sales', param: false, group: 'use-cases' },
  { path: '/user', param: false, group: 'user' },
  { path: '/user/:id', param: true, group: 'user' },
  { path: '/user/articles', param: false, group: 'user' },
  { path: '/user/ask', param: false, group: 'user' },
  { path: '/user/circle', param: false, group: 'user' },
  { path: '/user/comment', param: false, group: 'user' },
  { path: '/user/exam', param: false, group: 'user' },
  { path: '/user/fans', param: false, group: 'user' },
  { path: '/user/follow', param: false, group: 'user' },
  { path: '/user/learn-record', param: false, group: 'user' },
  { path: '/user/profile', param: false, group: 'user' },
  { path: '/user/qr-code', param: false, group: 'user' },
  { path: '/user/realname', param: false, group: 'user' },
  { path: '/user/resource', param: false, group: 'user' },
  { path: '/user/security', param: false, group: 'user' },
  { path: '/user/sign-up', param: false, group: 'user' },
  { path: '/user/subscription', param: false, group: 'user' },
  { path: '/vip', param: false, group: 'vip' },
  { path: '/vip/credits', param: false, group: 'vip' },
  { path: '/vip/details', param: false, group: 'vip' },
  { path: '/vip/enterprise', param: false, group: 'vip' },
  { path: '/vip/referral', param: false, group: 'vip' },
  { path: '/vip/refund', param: false, group: 'vip' },
  { path: '/vip/trader', param: false, group: 'vip' },
  { path: '/voices', param: false, group: 'voices' },
  { path: '/wallet', param: false, group: 'wallet' },
  { path: '/wallet/bank-cards', param: false, group: 'wallet' },
  { path: '/wallet/recharge', param: false, group: 'wallet' },
  { path: '/wallet/recharge/fail', param: false, group: 'wallet' },
  { path: '/wallet/recharge/success', param: false, group: 'wallet' },
  { path: '/wallet/withdraw', param: false, group: 'wallet' },
  { path: '/wallet/withdraw/records', param: false, group: 'wallet' },
  { path: '/web-tools', param: false, group: 'web-tools' },
  { path: '/workbuddy-reset', param: false, group: 'workbuddy-reset' },
  { path: '/workflows', param: false, group: 'workflows' },
  { path: '/workflows/:id', param: true, group: 'workflows' },
  { path: '/workflows/instances/:id', param: true, group: 'workflows' },
  { path: '/workspace', param: false, group: 'workspace' },
  { path: '/workspace/:id', param: true, group: 'workspace' },
  { path: '/workspace/permissions', param: false, group: 'workspace' },
  { path: '/zh-TW/use-cases/ai-design', param: false, group: 'zh-TW' },
  { path: '/zh-TW/use-cases/ai-edu', param: false, group: 'zh-TW' },
  { path: '/zh-TW/use-cases/ai-marketing', param: false, group: 'zh-TW' },
  { path: '/zh-TW/use-cases/ai-research', param: false, group: 'zh-TW' },
  { path: '/zh-TW/use-cases/ai-translation', param: false, group: 'zh-TW' },
]

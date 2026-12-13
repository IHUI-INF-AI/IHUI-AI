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
// sourceCommit: 196a694399531cdf0e77b8d0b8201a6693aa45e0
// inputsSha256: 9a755e2092a015eec3d2770bef6bd68f7e12847bae6fe1e73d52e8804b318601
// input: apps/web/app/(auth)/apple/callback/page.tsx 89fcde351942f1e6cd19e976c3fec39222e80a77396a1d413d16f450d9f95cd8
// input: apps/web/app/(auth)/callback/page.tsx 5c520fe4b95ed2f55bc6ec9b171f5cdd1deab6834238931021082337e3fc26dd
// input: apps/web/app/(auth)/forgot-password/page.tsx ebf3e4b50c09d9871131b9fbdc5cddb79c0f9c73bc5775c5ce56dd08a0fa2443
// input: apps/web/app/(auth)/google/callback/page.tsx 778afef2ebe7dc574ecbccd2167821beeceafc85382cc082b3f6786d2c6b75be
// input: apps/web/app/(float)/master-float/page.tsx 9c68b8a98724c039ac7934a35ee8abd3914f9a9b0566aee94a7990b1f099c004
// input: apps/web/app/(main)/a2a/page.tsx c34a4f04c9c512656bcf5ac3953b70a37921d006c63f01521f1b607b85b12d78
// input: apps/web/app/(main)/about/page.tsx e4da87e33fd75de0c793af97c5b89a73f0ccae6d409ad55be622611b367317be
// input: apps/web/app/(main)/account-pool/page.tsx 80bda40b8f63d046688e894157f193e345ae1a6d64e98ffc6579b78ce590037f
// input: apps/web/app/(main)/activities/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/activities/page.tsx 7e3ce0c871cb897333af1a71b5af08f0ae217f7c51edd5e8d2471773023dbc36
// input: apps/web/app/(main)/admin/about-us/page.tsx e54707a1581a51e13b68bd0fec6cc50acaf906ebf67dd63b42df85986bb644e4
// input: apps/web/app/(main)/admin/advertise/page.tsx 9441858655e56f815c979141a0c7580cb3e156bb5e4144cac58850d732cb3004
// input: apps/web/app/(main)/admin/agent-rules/page.tsx d30aeeab61a6bd8353063225cbceb0b18818b54ea9d037471b51d1b01144ded0
// input: apps/web/app/(main)/admin/agent-task/page.tsx 98e25f269756171f0841d5f1f44aad85790b7def3f8993cd8cd229cda1f211ef
// input: apps/web/app/(main)/admin/agents/categories/page.tsx dda76668817127bffb76ccbb13061cc60f9e11ef3cff051bd0a8ce9fcce619f1
// input: apps/web/app/(main)/admin/agents/examine/page.tsx 95e4d1b6ecc19f6abece76f732356cb77ba0441f8a2ab89f634cb68240e1be5c
// input: apps/web/app/(main)/admin/agents/page.tsx f07d2dd61cae9d9c5ac04405e3f08ed7d3cd7fdfb67762bb73b2d214ba9c2503
// input: apps/web/app/(main)/admin/agents/settlement/page.tsx f8b8c430b6f86a90f930101260d2a930639473ef2e7197c1639bf0b62b9a0939
// input: apps/web/app/(main)/admin/agreements/page.tsx 6f2b33fa7f02d6378fa085ca6fc9c5745184b1caa184c0a5b404fdb5c2e01696
// input: apps/web/app/(main)/admin/ai-cost/page.tsx fcf31e575794346ea4823af4bbfa3a889511ecd6cceda9c78690ba41650482a8
// input: apps/web/app/(main)/admin/ai-feed/page.tsx 4677808b6009fc5b23e08eb5eb25db601b9b6aac05a0811238a3800b159815ba
// input: apps/web/app/(main)/admin/ai-gc/page.tsx 92cd67dc8362ca90a5024337626a525a50aaacb580513b3e3493e4d38e9cf60d
// input: apps/web/app/(main)/admin/ai-metrics/page.tsx f46f929cdcf88d07e303a03b58ee061effd0c68988411860bc0f8c435a961215
// input: apps/web/app/(main)/admin/ai-models/page.tsx 6e0c3f7de875797eebe7f1023251f454a4fd9d806e16d4c9119910e1354989f1
// input: apps/web/app/(main)/admin/ai-pricing/page.tsx aeba791f4bd01b26a5828f9b16104aa5c5cc076a046f2a233a55faa5d3d70969
// input: apps/web/app/(main)/admin/ai-skills/page.tsx f7ecefd78d6ced58516553afe7995db1a76223756e45934c7162dae96ce8a79c
// input: apps/web/app/(main)/admin/ai-world/sites/page.tsx a21c9fc198de7e0c944861e7da2662c0ff150c8f69e37c51acd2cbb25f9f7250
// input: apps/web/app/(main)/admin/announcements/page.tsx 32dab6ec13d951b763e3b41fddfb10b1c37ba32e3fe498482c3cd61b1448470f
// input: apps/web/app/(main)/admin/api-debug/page.tsx 069a6a40b06ac620f2fd60807dfa6a20cde671701a2cb8020401875dbb53a0ef
// input: apps/web/app/(main)/admin/api-groups/page.tsx 25ce7a9d414a8473dbef49bce318e24fbe345b57dc66ec287841a744e23d0dc3
// input: apps/web/app/(main)/admin/api-logs/page.tsx 5d1401a8c5a35233f396965956c8f4f7227ea67dfd1d331107ed2a83dbc255af
// input: apps/web/app/(main)/admin/api-platform/apps/page.tsx 9f73c43dedc59b957081224eb2487176e9cf91f7bd7e1dd1348a504744895f6b
// input: apps/web/app/(main)/admin/api-platform/billing/page.tsx 7b7a70832cc3ea7ad0fbb1b6be998b8bc97b89c18cc9f445e85879cd13219090
// input: apps/web/app/(main)/admin/api-platform/packages/page.tsx 8c0ba568d76ff7b2d36cba4bfd0e45af778d4d2f33e5011b745e72f711bda541
// input: apps/web/app/(main)/admin/api-platform/usage/page.tsx 4a79bf8b6e84b027952b21fde74a88ce0cb33e8e43af69d1288aed983f0aa3b0
// input: apps/web/app/(main)/admin/api-usage/page.tsx 8220f6c84fc31c38ca25468f46b46793015e2e02a2ac428b97b0a1260b8d9d4b
// input: apps/web/app/(main)/admin/articles/page.tsx 5f7ea8ae2c982995db88fd8d52ea4c04ab3d1e2b4bfbf522ba4d4fe1efb89e7a
// input: apps/web/app/(main)/admin/asks/page.tsx 808b7c0ef1c34f7a2067fd5d1e91622617e3136ef2c9e22c05a92e4134a5a600
// input: apps/web/app/(main)/admin/auth-accounts/page.tsx 5dd41ab6cf4ca4350b5bfaa222251e37cbf21b692770af3ee6c16cb4fbba7ea5
// input: apps/web/app/(main)/admin/auth-dept/page.tsx c9048ded53514cec2b0424c48f9cef77ef7ada1c768d7de643879d0008ae45ef
// input: apps/web/app/(main)/admin/auth-find-info/page.tsx e3922f8fed06c2b34bf455ced406b0cc3f90b2540911dca74ca6aba08908396c
// input: apps/web/app/(main)/admin/auth-role/page.tsx 55a0226fc98316355db9fc2b482aa8d70a1649527c3dc71fa2d629159bb84013
// input: apps/web/app/(main)/admin/auth-user-vip/page.tsx 91ba9859b6bc824d945ab217b01eb43a5453995e0c305ea65978d743dd7f5c1f
// input: apps/web/app/(main)/admin/auth-veri-codes/page.tsx feeb89ee9fe7d02d05946c3c8911d4dbb0d7f514e06f04a12ac1637fa096a77a
// input: apps/web/app/(main)/admin/backend-health/page.tsx 11d8aa6e1ef9037f440226a5d2716c301efc6f6e3cb1c6b8b836876de98b9101
// input: apps/web/app/(main)/admin/backup-jobs/page.tsx e6966f96fb0c0eec6d51903f45c8c7282768c31b3a7b75be61ffaa38f52e98cd
// input: apps/web/app/(main)/admin/behavior-analytics/page.tsx e5e24afb7818cc6838ae459c8448a2d80cd7f323ee4ac0b3f4fcc8257377ace8
// input: apps/web/app/(main)/admin/behavior/page.tsx 2aaa670a541dece64f90cc1f31ae238b10a86c2748a115341bbafb1dde7742d9
// input: apps/web/app/(main)/admin/bi-dashboard/page.tsx 7b0e21174ae5e40166037c0e3ce74ce90e33b53bbe9d54bc7c687f151633224c
// input: apps/web/app/(main)/admin/carousel/page.tsx 6bd992ff8533550a2ea76306b06b68441949bde164b87b74e254a6b71546c9a0
// input: apps/web/app/(main)/admin/certificate/page.tsx 6dc14c334c1d6591cc7efb3f210ad7585d7c096640fec841c5e8cde5d7b3fa48
// input: apps/web/app/(main)/admin/certificate/templates/page.tsx 6e8f16f9deea1dce5b93278edfc2a0dd49aae97c5cf31c65d10ec35928e82b32
// input: apps/web/app/(main)/admin/channel-quota/page.tsx 5f79c461ec1ac849071a6f981f22b34a110c8b85bbc700712cd0481471322246
// input: apps/web/app/(main)/admin/circles/dynamics/page.tsx f9d4601764e85ee313a870e2615ab57df4ef22625a3784a8d11ce73ed4771f51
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
// input: apps/web/app/(main)/admin/comments/page.tsx 6d92aec38371478932eda0b1b92f44eae292dc34b80dfb8288d16b20ae95bf03
// input: apps/web/app/(main)/admin/configs-spec/page.tsx 5d7ff9320019aa4f802c20bfdeb249782e3cba324488cc572ae6ef39683dc981
// input: apps/web/app/(main)/admin/configs/page.tsx 3f4dfef1267c578a6dd991496fd01a2b92528792e6f30f8c7d6ff4206080ba84
// input: apps/web/app/(main)/admin/contact/page.tsx b32aff09b62ad9a7f7f76eb3087f1499cb2c3548224c0215f5c75ffd69c53fe5
// input: apps/web/app/(main)/admin/crew/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/crew/page.tsx c982e21215ddad781d665bf84d22b77dbdec844d2c584b0f850c6eb6f89a104f
// input: apps/web/app/(main)/admin/customer-service/page.tsx b0f78c9de75f4c432b0811890fe09cae2e154bb30c4db512e78594d7c207d37a
// input: apps/web/app/(main)/admin/dashboard-stat/page.tsx 87545074914aedce8f358c8e84575b7126dc5043429a787872153aebaa28cb7a
// input: apps/web/app/(main)/admin/database-optimization/page.tsx 2e20adb3fae9c9c9e8a76b80b6ef97a3721ebf8cdbe9f8d51d1503764fdd3f40
// input: apps/web/app/(main)/admin/demand-audit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/demand-audit/page.tsx 3adf6d6d8b9e30ef59999da285d66e50903d608f6a092fce5e3ae5c01102d659
// input: apps/web/app/(main)/admin/demand-square/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/demand-square/page.tsx 4822c5d4a26ae1aee236887ecf44dfb49086b616a1b8901d5372df9b485eb71b
// input: apps/web/app/(main)/admin/deploy-diagnosis/page.tsx d0dfde06d06dca4aa4774759eeff70bf939411d2882dd455667af97696e42a54
// input: apps/web/app/(main)/admin/developer-link/page.tsx 8e55b00b63c3f7f379701ccca4fb2f2642754f6d82c1e5f233c32cc59dc5a3d0
// input: apps/web/app/(main)/admin/developer/page.tsx dc02fd2f9b1d2e13a5c7f2800e016dfb27691d32bf2871212df50bf0987a0811
// input: apps/web/app/(main)/admin/dict/page.tsx b399a36b75619589e3ae8dc895a5c4c55d3a0f35f8bee7c39a5a5f49922e82e6
// input: apps/web/app/(main)/admin/distribution/orders/page.tsx 7f0d7327048d997c01ba027f3b71652f1fdd7674e371e517cd25b912187f96d0
// input: apps/web/app/(main)/admin/distribution/page.tsx 27a15f97d9c1d73f3c272e77ded1edec6a286fa8a0c796118c5d577957480aed
// input: apps/web/app/(main)/admin/distribution/rules/page.tsx 3eacd260bb8ac0b6e764f589e8f26d522e7091283ef16b13bd5f074a62572918
// input: apps/web/app/(main)/admin/distribution/settlements/page.tsx 5b36113f37fa740bc4cf04d8d6130f33abb263e90e6ba9ec4574f62ac5e9d65a
// input: apps/web/app/(main)/admin/distribution/withdrawals/page.tsx c55128f3bb9bcef5dc92d88423eccc0e0aa59abdbffeff17ded9f0b5628e8de1
// input: apps/web/app/(main)/admin/docs/page.tsx 420f7b6251366e71ca24c0a0f1755d6f5af3a2e3f12ad314731555651edf59da
// input: apps/web/app/(main)/admin/downloads/page.tsx 9a3d82259eea44f1730da0e22795f438926715ae737109bca4c4d2f837b58d4b
// input: apps/web/app/(main)/admin/edu-settings/page.tsx 6e4f1709f5ce71f0afb4147431b28b18967099e89be413a4cbcbeb55d4fc718a
// input: apps/web/app/(main)/admin/edu/answer/card/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/answer/online/page.tsx 5086528b4f4a92c762800b7cd5b216c586696a98d32384dedf96e8d0ef94e46a
// input: apps/web/app/(main)/admin/edu/answer/page.tsx 6c81013b5d68c42d4325bb962aa4b8658d4c2927621f80fd1cd0bad151534037
// input: apps/web/app/(main)/admin/edu/answer/programming/page.tsx 44ae9387c74d9dcb77387c8d3f1a122f5a647dd62b940949121cc1fe399a994c
// input: apps/web/app/(main)/admin/edu/certificate/issued/page.tsx 83dded42843ccc26f94f7bf445c4b4adb579fb16692d31660ddcd0bb381d589f
// input: apps/web/app/(main)/admin/edu/certificate/page.tsx d6e99d4f609dfcea156db1d0a30b7d8945d5a4cb4cbac7689d2f6d09b0462007
// input: apps/web/app/(main)/admin/edu/certificate/templates/page.tsx 29444a8ea2d50118d0891a0a85ae49adb211eeff11b2beb4a541f26671c1708c
// input: apps/web/app/(main)/admin/edu/class/members/page.tsx b30a6e73445e724df0248391e433ba1b695a34df17d86ee8b0305a4c3057677d
// input: apps/web/app/(main)/admin/edu/class/page.tsx 28448afcb641e85a2c02a18c81c0806aacc49a201ffc1aba60abf563dce7ea06
// input: apps/web/app/(main)/admin/edu/class/schedule/page.tsx 7f0b5e6857f58048f1510db8040ef130467d854549cfb743636f0b282bfef84d
// input: apps/web/app/(main)/admin/edu/course/audit/page.tsx c227b301af4f1a5482a6d74b28640c715b327de56775096d9c25c68d088db77e
// input: apps/web/app/(main)/admin/edu/course/categories/page.tsx 98b70206f6b702665f7bd6ee7a5cc7c05651f94ac5928e21c84ed813bcbd238e
// input: apps/web/app/(main)/admin/edu/course/chapters/page.tsx d3748e9e219776aa38582e3ed5e813cebedaa1c7ced96f4c2c05bb2ed2d2d84f
// input: apps/web/app/(main)/admin/edu/course/page.tsx b546bff8a055e1f9984b69673114851b48a9e84e9fc3e894a7b7ef2e8259e5a8
// input: apps/web/app/(main)/admin/edu/course/pay/page.tsx 1b71026488037c1062882d17d559c783d3a829b936065fdb90af340f0d64bc3e
// input: apps/web/app/(main)/admin/edu/course/platform-log/page.tsx c50ed06984d027f80edbeacdb9d2468ec8607487fc0f8a30b147b76ae5c6193b
// input: apps/web/app/(main)/admin/edu/course/trash/page.tsx 71aaa9b2eae0adb181edd42469e6753dd58b176d9722d04795babac37f2331f3
// input: apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx 8a6c626ba42be5ab3370b49f37a15241da5b99ac7545a5b0a8db90b023beffe1
// input: apps/web/app/(main)/admin/edu/exam/categories/page.tsx c0d7f901f47b156b2fabc119df31422da012ae5c2af0c4a0df474836555ff704
// input: apps/web/app/(main)/admin/edu/exam/grades/page.tsx e80d1603403daf5410dd1bb8befe328aa83de6ea77eaf5a3aa13d5d633a12011
// input: apps/web/app/(main)/admin/edu/exam/page.tsx 5258ec91fecb2437820a155d4feb707e5358d1821a31774c184d70a644063acb
// input: apps/web/app/(main)/admin/edu/exam/papers-manual/page.tsx 627b8c5cbc98868e4ae9ad020250de2de0750a8b14f19ded5afd35b3e7718182
// input: apps/web/app/(main)/admin/edu/exam/papers-random/page.tsx cebf6e01b0c9d19e94a032e995172680321f07ecf0e05889156cf9d5be03429f
// input: apps/web/app/(main)/admin/edu/exam/papers-template/page.tsx 7c707b993f374a46fa8ed6df417e639ea77b2c54574fbaf78fc3424ffb30ba77
// input: apps/web/app/(main)/admin/edu/exam/questions/[type]/page.tsx c5c8fa3d65e42ebb2952ae0b71ed59094fddb8a0c1210b97265dd7022896c787
// input: apps/web/app/(main)/admin/edu/exam/questions/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/exam/ranking/page.tsx 99514b020b89ccbdc5b98fbff1d42b1fc716bd38d45844b793462925b73cc10c
// input: apps/web/app/(main)/admin/edu/exam/records/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/finance/invoices/page.tsx fb5e5552a5e5cda86a4b522f907cd8cb6b781f894c5366e64e944994a02086e5
// input: apps/web/app/(main)/admin/edu/finance/page.tsx a41094ccb83de3b172d61bc56d21a870b83630865af4ac31c127b6bbf13c8488
// input: apps/web/app/(main)/admin/edu/finance/statistics/page.tsx f7498a264387985d7c70f4b7559b7bf8f1d890a206014d3f433f2d67a977e0aa
// input: apps/web/app/(main)/admin/edu/learn/community/page.tsx 3ae110f848de074844090b1b9e943c38d48beaf4ee9afd430744f30fef051cf7
// input: apps/web/app/(main)/admin/edu/learn/homework/page.tsx 62fcb7e149777144efdcfefafee3b01c32de6de89aa4f5c1fae9d495e159abef
// input: apps/web/app/(main)/admin/edu/learn/live/page.tsx aa62a30293ac6486c464c701c0826ace94ef83564d63a604b457aa137daf570a
// input: apps/web/app/(main)/admin/edu/learn/maps/page.tsx cdbf44c09560c8164240d063fafb99dab529c72185a6cb48ecc6ee02053dbca3
// input: apps/web/app/(main)/admin/edu/learn/materials/page.tsx ca67e4e37db41b722964489b81af30226ebc573b1e8a3c479d7418cdba0080f6
// input: apps/web/app/(main)/admin/edu/learn/page.tsx e5bda7170d5514fb884cd336688b740ecd3fdc0c807c6c5a36ecf42c3f5439cf
// input: apps/web/app/(main)/admin/edu/learn/plan/page.tsx 2c399fe317727d7efe786a0f1a5026ed658c4d7d806e77ddc5481f151c0148b2
// input: apps/web/app/(main)/admin/edu/learn/progress/page.tsx 2d1a32c3408bb723f905bba859af4a2e148668078d52c7aeeeb91a1948797b37
// input: apps/web/app/(main)/admin/edu/learn/ranking/page.tsx 8f77de4c1ff6a6278ca0088f67b86dd29a9f00fb0c81ce9910ab33481b088efe
// input: apps/web/app/(main)/admin/edu/learn/recorded/page.tsx 27cd9b0a61aaf2d6619214a60e4203d1ee5093bdc952a89e9bed99e9e9de4193
// input: apps/web/app/(main)/admin/edu/learn/records/page.tsx 9c6a7c43123028bdb22ef193aaf0cf4aeca1c1faeca2e2866a7d62f4c913c270
// input: apps/web/app/(main)/admin/edu/learn/remind/page.tsx 05a87cc39ba833e84942d135716e88c34bf032560df2efadb469eb061bd69ac5
// input: apps/web/app/(main)/admin/edu/learn/signup-batch/page.tsx 520ffe22c70116ea12da4947e396f6c180d206f206b4d8e817a5ccef6a77a942
// input: apps/web/app/(main)/admin/edu/learn/signup-batchlesson/page.tsx 18724a9f549d4c6845a9f770a6639a17c181246dfbf4016c0d105bc39c734342
// input: apps/web/app/(main)/admin/edu/learn/topics/page.tsx a99e0e0eda500944b59dba880c5d236d2585b5292a9698bfb584c9f34a9c54b5
// input: apps/web/app/(main)/admin/edu/organization/page.tsx b6b281c0754dbfa215f39cb425e812175c61a2437a4ca837b8ebc0b5c4e24121
// input: apps/web/app/(main)/admin/edu/page.tsx aa17d2727bb10f836a234d071402083bf641459d431bf6475ce4d231e3907cac
// input: apps/web/app/(main)/admin/edu/platform/page.tsx b1e9dfa0c07f32c2ba802d8e750196796380fce1b9e4129806738f89372d1cb9
// input: apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx 7cb0c91f384a7ac4868a5f49b3bf1546f0b99af07f7e549d6d8bb0ff08445d37
// input: apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx 0b2cd66bff04cdfa6379f29ad56f6f6b9f97911c1ce6dbfd52436a496be30392
// input: apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx bfd56be38a09de4d7712cba544e66b1e0925cc49659b0cb0c893e411ba3ca8d6
// input: apps/web/app/(main)/admin/edu/reports/signup/page.tsx 904a6dd220e0d4a1784219227f6cd65e6425d565b5f4af3d2169e2451f4f4ff6
// input: apps/web/app/(main)/admin/edu/student/detail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/student/levels/page.tsx c31c05fbcdac2cc6d9ab26069f637166ea48171daa346573f4e3886700dbbfd2
// input: apps/web/app/(main)/admin/edu/student/page.tsx 2b4794ac0d39914e53ee5074a0f08145242ea9299923380420cbb63a114a821e
// input: apps/web/app/(main)/admin/edu/teacher/detail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/teacher/page.tsx e870ae96bfadad4c1c421fb127ec224724524c73dd3db3c5367c5b71740104fa
// input: apps/web/app/(main)/admin/edu/teacher/review/page.tsx 3544e54f309bd1d12ed4edec69454f69071cad1d858d41f901b34bc2fcd5e1a5
// input: apps/web/app/(main)/admin/edu/user-platform/page.tsx 7709d2d476b739152814a0f26c45cd20d36791c85ffd981a91b05dfdbba6f642
// input: apps/web/app/(main)/admin/edu/zhs-identity/page.tsx 27cefd8b64a0d82ec1dfdefa281a6626124d5f71e67c6f2b2b5906be3e23ae64
// input: apps/web/app/(main)/admin/error-dashboard/page.tsx c73dae5512eba78412cb45ab7a67f349e18b80a64cef51f02b4cebcc6924d6fe
// input: apps/web/app/(main)/admin/event-bus-monitor/page.tsx 6147a3dbf0ca3edcea9dcb5faf05bd524580cafcf46eee3a66b705210056722a
// input: apps/web/app/(main)/admin/events/page.tsx 134ecdb6ebf0a06df30a36908188ae3d3e2ed775d7e2fc2e7d6eac6e8d719227
// input: apps/web/app/(main)/admin/exam-marking/page.tsx 4fc85ff9dba9eae0a9afc4f7c66aacfb20c72b7784bb269628fddd841fc1d9e3
// input: apps/web/app/(main)/admin/exam/categories/page.tsx 163ac24e26aa4dcefd23ba2fc6d7ede84c2e149524faf2e92a1e1cdcfdf3b36f
// input: apps/web/app/(main)/admin/exam/page.tsx c17fbde2106303907f3139a30fff39641a9ded4071e956b6cebeadbbdd16a104
// input: apps/web/app/(main)/admin/exam/questions/page.tsx 66edcb2907e55a9a47d1d60a878233400949c085414f803b81c61bf99098e66b
// input: apps/web/app/(main)/admin/exam/records/page.tsx 66edcb2907e55a9a47d1d60a878233400949c085414f803b81c61bf99098e66b
// input: apps/web/app/(main)/admin/exchange-rates/page.tsx ab2457a268b96012201fa5418d15858fb86037967cb0c2a7147c35f795439ba3
// input: apps/web/app/(main)/admin/feedbacks/page.tsx 2ebe8a0930e86b9d4a570535ab05debaea54c63e7e3e2113041e768cb6fa23da
// input: apps/web/app/(main)/admin/fin-accounting/page.tsx 6eb99aeefffaca4e01ccef4d2a2985b453858837253d804919f3f14b29c699cf
// input: apps/web/app/(main)/admin/finance-ai/page.tsx 361e760d45f55e39491f0eb036d4be829382b6e2c4676079898b8546840ec52e
// input: apps/web/app/(main)/admin/gen-apps/reports/page.tsx c30de7654a0824baca1e6f34ff8973c6ed338242e843da5b81db505ce0b03d2b
// input: apps/web/app/(main)/admin/gen-ui/ai/page.tsx b2fbbc2274b20998e5b9f660a98eecc41fe39f297bb9f52fafb72e5f4ffaab34
// input: apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx 4b73aaaff293401d5ab5b943e09f6ae3cef3145a5933bf0b8063bbb0394013d0
// input: apps/web/app/(main)/admin/gen-ui/drift/page.tsx a86a356711a26b44c4d3ecafebd0abf77d65abef5586a14b04d9e89f7ca627ef
// input: apps/web/app/(main)/admin/gen-ui/page.tsx 802f331d938d1d0efe9634d9e1b637de389427baf6b869f593350c8e693a1536
// input: apps/web/app/(main)/admin/gen-ui/preview/page.tsx 77dfda9ec682f6130f5d1241d4645d9f9def83b6a2896e34cd38396bf4402440
// input: apps/web/app/(main)/admin/gen/[specId]/page.tsx 21f3d1ba00c31e2c09644693d8684cfc457516ce170bba4137f2948a2cf2b48c
// input: apps/web/app/(main)/admin/github-app/page.tsx 0b0e9679928b6d131773bd37e21a559f305bc1b1d85c3bebe6566418ded71c41
// input: apps/web/app/(main)/admin/gray-release/page.tsx 71b71ecf7e0d4bb473e8adebd421eb6c8596366d5931d1db6c1387fec61431d2
// input: apps/web/app/(main)/admin/help/page.tsx 6355809b60167e903124855dfad930912fc86c3f224ca3ffded662a40c5c91c1
// input: apps/web/app/(main)/admin/home-schema/page.tsx 2f5cfe985dc0fe7932b8b283718635c5311d92f59969d2a5ae1c1121db1da865
// input: apps/web/app/(main)/admin/hr-approval/page.tsx 766ffdb4dc1e8a05d427cb5d2bf5ef556d02dc3e6dcb73a01ec42b43107e85e8
// input: apps/web/app/(main)/admin/hr-attendance/page.tsx 8cccd4416dc371674572a6e8df8d72af5ebf13489d5f66043662b39aa2ab95bb
// input: apps/web/app/(main)/admin/hr-data/page.tsx bec565593a88a1ac615ae4ea1995f22525e35bc7e06b78c270d3c2702528e9e8
// input: apps/web/app/(main)/admin/hr-lifecycle/page.tsx ddffe9727f99507fcbf2f82f936abf9f4fef695cfe48a444d580799876e02336
// input: apps/web/app/(main)/admin/i18n-dashboard/compare/page.tsx c2edf5e126676e7bc6f8ac2d59dd34f6a1798153bf5d168c3c715a17c84ca1ad
// input: apps/web/app/(main)/admin/i18n-dashboard/missing/page.tsx 0584dd797edad706df1be31a1d1edf44a091624e331b9e7c1c29693b87d9755b
// input: apps/web/app/(main)/admin/i18n-dashboard/page.tsx fca1209034ae747d23a322bb5dd5302dbc4243b02a22fb9d6ed2dcf53ddc1982
// input: apps/web/app/(main)/admin/identity-proportion/page.tsx 57ec3e5a40916993feaed03acf47960d49d36e43764d507f33a1d2f3c94c13f8
// input: apps/web/app/(main)/admin/im-channels/page.tsx 186fbc488dcad0bab1a1ad4b7c7ea52355a0dc43c16e5089c65ac6058a17f467
// input: apps/web/app/(main)/admin/integrations/page.tsx 9b1cf289f15de6094db2780e0ab72231f3771270b0c4a56302669453840c581e
// input: apps/web/app/(main)/admin/invoices/applications/page.tsx ba18478e53ae6d5be3754a83315cc6dbddc34ca91350ad1266c344e632e642ae
// input: apps/web/app/(main)/admin/invoices/page.tsx 0b77dc0f15772eb9186a77c48b99567863f4901d837af148dfdfff57364cafca
// input: apps/web/app/(main)/admin/invoices/titles/page.tsx e285533f4438e5ed55eea3426a0b81a80999b7ff6e36fbdf5f87c18566ca0ce3
// input: apps/web/app/(main)/admin/knowledge-rag/page.tsx a1c76b26bc08d9a921cd42f95a6d6fed9c392dd755b2322af104054e435b16e1
// input: apps/web/app/(main)/admin/learn/categories/page.tsx 13bc96b6f834b3492c343b81a67d7980e30cfa7fe39b8650e850993820937512
// input: apps/web/app/(main)/admin/learn/chapters/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/learn/page.tsx 701818f754e8ca93bcbe9f58052a2f7b047e00430e624188494015b56e262c31
// input: apps/web/app/(main)/admin/learn/signups/page.tsx ffafe481ab648fc5f229c1caa08711643f8ba01e4cd94e8de0b9d77eac00c4da
// input: apps/web/app/(main)/admin/learn/topic/category/page.tsx a0d11f35f0121ef85f829960d7028c24bab0cf940d5414ce2c290b5817a97482
// input: apps/web/app/(main)/admin/live/categories/page.tsx 79a1cc0d600581d79efe1e5eae26dda54b56022bb74b0c14a35dc2d30e72a892
// input: apps/web/app/(main)/admin/live/lecturers/page.tsx 43135c26cbff2899554093a4450e67355144f4d2a0787d2d6532cc0c3de6c590
// input: apps/web/app/(main)/admin/live/page.tsx 396d686dee68edc57a6b642a5aa141dd6d6a5a354312e8e240b56b18b77996b3
// input: apps/web/app/(main)/admin/login-logs/page.tsx 83cd501f61baf887a8efb60b51daa8ed8a516cf742357681c28973c9df4d4434
// input: apps/web/app/(main)/admin/logs/page.tsx 20367e06ffd804910a52aa982906df42463f6882616375310d3709a1f1618621
// input: apps/web/app/(main)/admin/lottery/page.tsx d4142ce19fe04e49ecedb82ae9b5344ddefb040d2e3e26c7f04bb306920913e6
// input: apps/web/app/(main)/admin/member-groups/page.tsx 11b58cbec0f2428d1188f7c38e03b573b1c1c35ee3a68e119fb36f67364b0d11
// input: apps/web/app/(main)/admin/member/blacklist/page.tsx 2d6ad441c9ab0cbaa64d3bc071b2ec85f848ae11657ee98e6bfe4618293e9228
// input: apps/web/app/(main)/admin/member/companies/page.tsx 0900cadd2381dd18ec3413d01131097aa4093e53c5d3f383270f67a104c7cec8
// input: apps/web/app/(main)/admin/member/company-types/page.tsx 950260492c0f6c1cda34c3f82501171a4c683dd36617eac4a4668f3af7730de7
// input: apps/web/app/(main)/admin/member/departments/page.tsx de9681e53662a94196da90b282670077840152e48fa432b314d9395cada17e84
// input: apps/web/app/(main)/admin/member/logs/page.tsx a62c09454b62d5449a1ef9783c99306b6a1fd9f1d1d3df4cd1dd344fc4849bb5
// input: apps/web/app/(main)/admin/member/permissions/page.tsx 252480d8135d30f7c99b7f9d038d47882a8cb26c303b42433298e895428f2eb1
// input: apps/web/app/(main)/admin/member/roles/page.tsx 687a98f98a25f9b657d95bc18134dce11385ae901b06856dab268f3d4b8d6a4e
// input: apps/web/app/(main)/admin/member/unaudited/page.tsx 3bb5edbc842286c0141afda5d2667bb2232a5ef086732915ba2b0dcd35aaa516
// input: apps/web/app/(main)/admin/member/users/page.tsx 2c14de761d054515322432aabd37836062420a2516d3fa85ffc935299ca390c9
// input: apps/web/app/(main)/admin/members/levels/page.tsx aaa4dc9d13a3438be96f4e00fdb21125dd42ab3903a8593bfa6a4f735b6f2a74
// input: apps/web/app/(main)/admin/members/page.tsx d839b515801e2dc163585ce66060e1bd4ace6c79ff2c34ffc39d3bd26c5e02ff
// input: apps/web/app/(main)/admin/menu-permission/page.tsx a02bee797a3076b049c4f85651584465bfc8d01f136d6b8ff37c1cdfd03fabb4
// input: apps/web/app/(main)/admin/menu/page.tsx 71e5f09a302642e12bbb79ae52d04ec7451c1424768cc45c87e00633545d8357
// input: apps/web/app/(main)/admin/message-overview/page.tsx 5fa9e64648fc866014ac25f0211c73f3b40f1f6d058974fe38f9262945c6e5f6
// input: apps/web/app/(main)/admin/message-templates/page.tsx 22a511836f1f39f91fa7373d7ec067c3e32c6e56c1cfc2d60e063de224ae70ee
// input: apps/web/app/(main)/admin/meta-learner/page.tsx 0288ed4217725bead7545dd2e32b79a90df44470eae5b983936be57ae8939377
// input: apps/web/app/(main)/admin/mobile-adapter/page.tsx 825d68d270f86a875567c22e163238943688f65a3392885ffcd96cee38532f74
// input: apps/web/app/(main)/admin/model-pricing-console/page.tsx c9f9f6414608ff75b79035ac38ad8312ba2e69c04ba03aacca84952398fa92a5
// input: apps/web/app/(main)/admin/model-pricing/page.tsx e5329017dd45487360e27a429081afa013f012d2d80a5c50b6ddb44e7c637c39
// input: apps/web/app/(main)/admin/monetization/page.tsx c5fbb6699f113b996ed097c10c99fd91b903b11c003de03bfd21a32c74ee9b91
// input: apps/web/app/(main)/admin/monitor/alerts/page.tsx 286a26f2713bf833564704fdc776544e39a0fc819d18036edbc547261f7785d8
// input: apps/web/app/(main)/admin/monitor/dashboard/page.tsx 17dd0fbc3d03a4e9caf31052a831f5bdbaba1197a703bb62a6fe36bb003369da
// input: apps/web/app/(main)/admin/monitor/funnel/page.tsx f24859ede909ec2f4d0a0aee5756690d987a4e7d20e895f59a32999cfba9f56f
// input: apps/web/app/(main)/admin/monitor/panels/page.tsx 6b5a8ffc5337ccb2c88a504c1d5e64e20e9edf0ad450209766f1e045de63799b
// input: apps/web/app/(main)/admin/monitor/wallboard/page.tsx e5d8a24e7151ed7e6cd96ad92b4d090fe32fa779bd1622f601b7630c5b6b17b8
// input: apps/web/app/(main)/admin/monitoring-dashboard/page.tsx 9ddf9ac8836df0936ac237cd530ad8dd23c3545368a924b099f3d417c77389cf
// input: apps/web/app/(main)/admin/news/categories/page.tsx 1d75475391850a660290ffd021ad2a140f4c84a6418ef73a9a9039d5c698e26a
// input: apps/web/app/(main)/admin/news/page.tsx a742259eabd707bbb640beb5fc9af98a48aac47cc83d7b68708584b7d83ae920
// input: apps/web/app/(main)/admin/notification-channels/page.tsx 9c5aba029251581591dd172fa881eb8922e1c88ee27b9d541df2fb80ed894ff3
// input: apps/web/app/(main)/admin/notification-dispatch/page.tsx 72110e19238555a69726c747a46c80e77d64cf90cb25bcdd0fe7c8de810ba499
// input: apps/web/app/(main)/admin/notification-logs/page.tsx fc0daa448f5385f82d41b6cfe3c6aaa0f0223a06172d990d11bc1d7a19c0a8a2
// input: apps/web/app/(main)/admin/notification-preferences/page.tsx a7468b2097dfb0170131a413976c0f3449c26c242261e68aefb70dda7d8f978f
// input: apps/web/app/(main)/admin/oauth-apps/page.tsx 972060269ac7af5912a465022ae3446de8525d1878bfbb9d58c3ad9d48fb7361
// input: apps/web/app/(main)/admin/oauth-audit-dashboard/page.tsx 3cb6bd112e0d19fb32f7150357abd225ac8e4e4a75f3b8bbfbda5048cbb53c82
// input: apps/web/app/(main)/admin/oauth/apps/page.tsx 100ba4c982ae38bdc079747b851f14f4ae073e79c68be3e94618cbdc9f471bc8
// input: apps/web/app/(main)/admin/oauth/audit/page.tsx 13bf06d5c6cf60786693fc0d3c4248c34fd178fe6138496bb3d0259690d7a26c
// input: apps/web/app/(main)/admin/oauth/tokens/page.tsx 6b414e045ed73f5ac2de7d2de2b553c2ce893f24eed9fded9f0cb696ea0ba33c
// input: apps/web/app/(main)/admin/online-users/page.tsx e6272da64f501721fa537c46682219506060379ad9bc837747cb043da9aeaa54
// input: apps/web/app/(main)/admin/operlog/page.tsx e1e1a0837b9581914aeeae63da4c8af3b2714a7f2359d1633f022e73ebb867a8
// input: apps/web/app/(main)/admin/orders/page.tsx 0a4bdffe2c606e83db135d8f1cef6b14d89cf55529841d06046842e8687ee1c7
// input: apps/web/app/(main)/admin/org-governance/page.tsx 946f5037e6291240c5f61af95d755bd7a6ca9c35b35e71336aa3b533cd205318
// input: apps/web/app/(main)/admin/oss-config/page.tsx 75b42afc17787715d1d290c460b9a5e57f85b0b2adee29da39f1274d12a450c2
// input: apps/web/app/(main)/admin/oss/files/page.tsx d48de986646ea5b614572fb87d561df155f9a6bd1fc5dbc9e6d1a23c7257da61
// input: apps/web/app/(main)/admin/oss/page.tsx 58b73d86351998edfc6ac9f30d4d773bf958e7f0ba91042217f57b9ea8dc1084
// input: apps/web/app/(main)/admin/page.tsx d06b47b76f357b7793b46765028c047c0f7fed0e46761299c05066f2c97c00ac
// input: apps/web/app/(main)/admin/performance-dashboard/page.tsx 5109b28fb52e96a5f14f9eb294303cf572c2ec34d0a89a07b484466355c84155
// input: apps/web/app/(main)/admin/permissions/page.tsx 98ccb07b3b1208dde796d9edba7853a45b9444a6ef0b456229d96324ce4fbc70
// input: apps/web/app/(main)/admin/plugins-stats/page.tsx 74afbe35f8821cccae87e6684c2943b9f7da46fdeef74ab57bd96d8ed4bc82c0
// input: apps/web/app/(main)/admin/point/page.tsx 1a121c79e7d3d6bfcaef0bd212e400b4040447e9b3999db098cfb4fd7cbac9b3
// input: apps/web/app/(main)/admin/point/records/page.tsx 33c2f5f0cd79bff7a0e9eed4aa634da09fc3604836dcbb2d3b741b5e2bfb97c2
// input: apps/web/app/(main)/admin/point/rules/page.tsx 2ec8f3f814c8a82d7a01c3a7590fd2c8c5650edf0aeed0f4382ac9925a6241bf
// input: apps/web/app/(main)/admin/points-mall/page.tsx 0b852b7665bd0c009a8d24cd4cc7c50b35ca6a833f4e4dd258468b1dddd206d1
// input: apps/web/app/(main)/admin/post/page.tsx 3172c614ed1529b71d41e9ef182c96c27ae33869d6c31fe5247efb9582c83973
// input: apps/web/app/(main)/admin/private-letters/page.tsx 51e7b93dfe20fa67566fd9bf16bac7137c21bd0cb25eeec4c009c4bf5664b159
// input: apps/web/app/(main)/admin/product-identity/page.tsx b4ebef022347f37a4fa09a1df3821a505361efee557752eb08d0818c4ff8f422
// input: apps/web/app/(main)/admin/projects/page.tsx 9430e3dc77bad81373f46842ce4007eff8c38a5dede845a91ca0ae7dbed91bcc
// input: apps/web/app/(main)/admin/promotion-rule/page.tsx 201b3643cdc971905d2e4beca0453c1b6981cb65390755f43d980e5c6d437e29
// input: apps/web/app/(main)/admin/providers-health/page.tsx 9c398ef3e5de763a1fb742de3a7c4ee5bc9dc0b2ecd7be36cdb1492c1fd0e660
// input: apps/web/app/(main)/admin/realname-audit/page.tsx 4b155fd182fd9e841c7655939aeaedbbe36f9fd0354820693a88a642d4631cc1
// input: apps/web/app/(main)/admin/recommendation-config/page.tsx 6294344e86ce2fabc082b708471ebc17ce311d9d6787d8a51a441af9ca279b8d
// input: apps/web/app/(main)/admin/redis-monitor/page.tsx b562584919fee37f83228787a452f009c97321c70a9f77a83332f58b3ef85b8b
// input: apps/web/app/(main)/admin/refund/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/refund/page.tsx 5c084eb3a42d57d1826cac0f9fd6db1db0a86b717c34422612f2ff1c98522e42
// input: apps/web/app/(main)/admin/relay-param-ops/page.tsx 162a84d11119e1249ff05958332a4a3901461f1c6a8607d851be14b3bd3edfdc
// input: apps/web/app/(main)/admin/relay/account-pool/page.tsx 67d62530466e95f1d4b9f4df6215255d153949313c5c236313a69ba99fd13e0f
// input: apps/web/app/(main)/admin/relay/account-proxy/page.tsx 3edc2c8bd079f441be23287ca04678304875268cc1448468a1aa2d809fa5695e
// input: apps/web/app/(main)/admin/relay/alert-rules/page.tsx 651aaae19f49f07b7d029593f4cfd8f5d20c51d6ce4d59981466b282493546c3
// input: apps/web/app/(main)/admin/relay/auth-sessions/page.tsx 3f8580d16e1257ed11be47dd50a2dcc11cba821e2d673cfe2e1a26b7e198789a
// input: apps/web/app/(main)/admin/relay/capacity/page.tsx 74dbe648953ab3994a5db6fb1e7c53b70ee57c24c501606941a03330d8e24b4d
// input: apps/web/app/(main)/admin/relay/channels/page.tsx 25b4a4a97cbfe3844670289515c2f4e1a75d0c627d740a9854a20039afb8d856
// input: apps/web/app/(main)/admin/relay/data-management/page.tsx 69d06b9741ab725650eb7abdc6080e70d01fa0c55e31527b229a6db7ccd02b22
// input: apps/web/app/(main)/admin/relay/discovery/page.tsx dc3ec681510b20a67e420a465450fc785a21db5c472cf385def02aead76e9bec
// input: apps/web/app/(main)/admin/relay/enterprise/page.tsx 9d1a13d8687dc342aff00abd44aea1e4712d8e588bc3c31c0ea038ad0bfbde54
// input: apps/web/app/(main)/admin/relay/error-rules/page.tsx 9f942b6c0e9c7acff7d9456fd73cc50fd481211e30b02b553adb8a8b8052f2ad
// input: apps/web/app/(main)/admin/relay/insights/page.tsx 1e91b3c564d9ce8eb813044bde2882901a7b9b1902dc82cec0d14d71d73e1d4d
// input: apps/web/app/(main)/admin/relay/key-pool/page.tsx a79ab9a902b1172324f7bf3229aa2d1363b96e60f46faf1e36108a4eb9a541e5
// input: apps/web/app/(main)/admin/relay/key-scheduling/page.tsx f09dc42cb9533b01670f9f8b66382ce348a598f15f9a9cc26e049b0523fcdba9
// input: apps/web/app/(main)/admin/relay/logs/page.tsx 77a2e754dce1955f4dddc28115a7afd3be3f1191e80caa85f40f6c8dc902e3c6
// input: apps/web/app/(main)/admin/relay/models/page.tsx 7fca463ff4c9c39a9bd8822d1d31e55591300bb5359ac0db0d85f30ecd187ea4
// input: apps/web/app/(main)/admin/relay/overview/page.tsx 0d96fe3591d85e2c5cb897a8677d6f3fc626d02177347d3ccc79766474d84822
// input: apps/web/app/(main)/admin/relay/page.tsx 92eebc5fc15fc75d9733b129dfc7548b2a9e6a2011c051b217ea406ac751be55
// input: apps/web/app/(main)/admin/relay/peak-pricing/page.tsx b74f4ac4da9830c7c9d5a8c3ac8996a8eb3233253f9b56379a081903d60f12a1
// input: apps/web/app/(main)/admin/relay/plugins/page.tsx d772ec209f4fc669a90958005e0951bba87cd6212f24c265c90bb75bd9d1d5ea
// input: apps/web/app/(main)/admin/relay/prompt-audit/page.tsx b6addd4d7eb0f0f4cc57999e9cadeeeea4c740d20953e9da2a66afbcfde96254
// input: apps/web/app/(main)/admin/relay/tasks/page.tsx cb94fba2afbf802f2033925d6da6cfe0ff0b6467e4a1ace935b4879e6edfb3b7
// input: apps/web/app/(main)/admin/relay/user-attributes/page.tsx 849b824df1fd567a1775b14f53b8a2f7ae2be151e15d131f223386c6e6bf1daa
// input: apps/web/app/(main)/admin/resources/categories/page.tsx 5af796cf40f01c11940a753a905928e27857f80e742a562ebeba8bea6a6c9f79
// input: apps/web/app/(main)/admin/resources/page.tsx bd192b5a2fb7387593768527ae019bc687beb4d7274b84a9097ff72bd23f09bb
// input: apps/web/app/(main)/admin/resources/product-categories/page.tsx d5e13108cb919289ef925e0aca9f59115fc99779ee29bc3ca5b6c69158867d05
// input: apps/web/app/(main)/admin/resources/products/page.tsx 16700aba202219accf8bb1b6ecd89da2d0398a6abc0c9924b8b9b18a323bf020
// input: apps/web/app/(main)/admin/resources/tags/page.tsx 8c9c78263d1263b506a9f16873687170db8c2b463bdd9cdd8a8d78b0a870bcad
// input: apps/web/app/(main)/admin/revenue-stat/page.tsx a88d241b0bd0adad7a8ad541c437c11cc8a1c5d38574eaeb2bfe1fa133756be6
// input: apps/web/app/(main)/admin/roles/auth-user/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/roles/page.tsx ced58c0003343d4d614bce73736712f709e6a51d94c537d0433775f3e7a7a133
// input: apps/web/app/(main)/admin/roles/select-user/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/saas/[slug]/backups/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/admin/saas/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/admin/saas/certificates/page.tsx 4bafa220e6b17a1f69f57dade66e1e6ce872608247ed477c12f53cf78472c3a2
// input: apps/web/app/(main)/admin/saas/metrics/page.tsx f411df3bffb32c3bea38dc6aa61e90a669a2fb653339e5ce1d36bdb8fe2e94bb
// input: apps/web/app/(main)/admin/saas/page.tsx 6278254dd94b3550d5162299f6cc84e143d8c000dbdf40172cdcb1149163c7cb
// input: apps/web/app/(main)/admin/schedule/logs/page.tsx fa8bf15b1ab3b8c8fe8d52fc0404314f54700d9596f92c70c054821e62f1437a
// input: apps/web/app/(main)/admin/schedule/page.tsx a28bd94e1ba89b6172ad66adc719e436ad072cc14ad6a8f1ca5e6871b1cb938e
// input: apps/web/app/(main)/admin/search-hot-words/page.tsx 22ad9dc3d05eb821b0e06f543bef95afd45d90d770e83531d8d8a405e699ecaf
// input: apps/web/app/(main)/admin/security/anomalies/page.tsx ae7b710869ffe6eacca8b42796ce5d5eb5b932573c7fef39e9e5d4955cfa1490
// input: apps/web/app/(main)/admin/security/ip-reputation/page.tsx 219587088377ac62ed1d17ae8873a5fa50493b3bd99ecaa8aa8a52c4fec4897e
// input: apps/web/app/(main)/admin/security/threat-dashboard/page.tsx 2e434f83626acdc84fb1542c09c822d954c7f43566839613020fd9f0eb78eb31
// input: apps/web/app/(main)/admin/sensitive-word/page.tsx 51d1ae6528d309ffbdf990c115c866724e94abb660a499df847f2c7ff3340d09
// input: apps/web/app/(main)/admin/sensitive-words/page.tsx 5d8bee99c14750646b47b0a164e99c2779077b740a8f194ae382762968f77b84
// input: apps/web/app/(main)/admin/shop/funds/page.tsx 34b9e89b96a47f6627cdffc75c6036fbd0efaa4568cf576a4f18d226257c74d5
// input: apps/web/app/(main)/admin/shop/payments/page.tsx 1e6ed91d64cd647e48e324e51c6839cbfc51f802a5a34ea03e9ca6feeaae2022
// input: apps/web/app/(main)/admin/shop/products/page.tsx 0698f91db37cc1b9e3d9842f19906ac2ebc5ef6fbd81ff46ffb4990977aaba7f
// input: apps/web/app/(main)/admin/shop/withdrawals/page.tsx 9fd6d279ce927c28b7b4a00ae341f8c547b664ee746a38ffb2e11b817317dda4
// input: apps/web/app/(main)/admin/signin-rule/page.tsx 38359e4259bd3ed3cc4e1ee5a0667db16f8180ef5bb38976fcb9ffc57fb67879
// input: apps/web/app/(main)/admin/site-map/page.tsx d9211e44a7662e56186b61bfd20bc277c282284ca4ef1306b571b7e0995ef7d8
// input: apps/web/app/(main)/admin/skill-batch/page.tsx 39f2ca02b87214ed6fd53448edf0867aa4e7591608b812b1891865d7824e6642
// input: apps/web/app/(main)/admin/skill-categories/page.tsx cd1a3a17a6ea26b3c82ae3773a38c8794823430adf24078cae1845eff813e06a
// input: apps/web/app/(main)/admin/skill-market/page.tsx 2521c13d576e091a299a9fdd213522b5493ddb7b7da3451694c96bc8f0b81284
// input: apps/web/app/(main)/admin/skill-stats/page.tsx 991e25cff285e901c0c8bbabb82af26832e6570b578daf67686f407f320d8c51
// input: apps/web/app/(main)/admin/skill-versions/page.tsx 25d8ee67db40e9c80f3f7ec4736d009bcd83a6ea4aab95f6ff00c0c2d2c24658
// input: apps/web/app/(main)/admin/skills/page.tsx 7d5a34a9e9b85637867cd36681cffc53f3c2428e45c49016ae617821641a4751
// input: apps/web/app/(main)/admin/sms-receive/page.tsx 18be27e95057aa42e1be98dcff197ff5215d25ccb1aa665e0e0fa9101df9001b
// input: apps/web/app/(main)/admin/sms/operations/page.tsx f2811f2c8a42c9a710310741ad26078634897703c75248f234c6343444791796
// input: apps/web/app/(main)/admin/sms/page.tsx a91ed9ff7fcfdb83f75c9f7cc3bec7bb49fd1631c00220904fc35af52d697711
// input: apps/web/app/(main)/admin/social-insurance/page.tsx e48a26a24054c52bb6e5b2cebac7a44fd3ce70225dbe37cfcd6af7c48f576548
// input: apps/web/app/(main)/admin/statistics/page.tsx adfc9c91f67ac0c329dd7f3ac4be5a382f4e118745014751d7e95649c825970f
// input: apps/web/app/(main)/admin/system/login-logs/page.tsx 76ac66fb1b5747aa76a99a82e0fbd49169d5f7bc6e9490a6f59e49f4414476c0
// input: apps/web/app/(main)/admin/system/monitor/page.tsx ab120e184546fdb9c8a99a7269b382710068937170462348aa8d935025d18f01
// input: apps/web/app/(main)/admin/system/operation-logs/page.tsx 56db3cdca447dabbb457788bea4432480d119421efa5c7409969ad28b7b26920
// input: apps/web/app/(main)/admin/system/tasks/log/page.tsx fe50aa64c0c6b8063cffb9191be1f514e17aee98693fff3b5a71e9cdd74a1a9d
// input: apps/web/app/(main)/admin/system/tasks/page.tsx d1608f071b6b25ee5ba75acf1bb1d3478d79b14c53f21d74d7e5ac863f0e38a5
// input: apps/web/app/(main)/admin/tags/page.tsx 660207305d747ddb8b05b6ec23082b8f860a77b540dee51028092f4bbdb9135d
// input: apps/web/app/(main)/admin/task-developer/page.tsx df84cad53b1980e448c1c6353868c8964cb9f5dbd6742b58ea52755c4b788e4b
// input: apps/web/app/(main)/admin/tax/page.tsx b11c874701d5c93dbea1848ced0dd18b252b9e538cfdeba30f1a518ae629910d
// input: apps/web/app/(main)/admin/theme/assets/page.tsx 9133b6e4dca0ad0211bd1236d78420d52185a41e3613eaed5af45a71623e632a
// input: apps/web/app/(main)/admin/theme/colors/page.tsx ec35b35b0bd73d4f13b59a6e4c45d4ccbc35d7efd2e09fef831db8385015200c
// input: apps/web/app/(main)/admin/theme/create/page.tsx 353317d1045ac3ca58e44011a85748cf820f2be5cc8278205d3e78f0f3708a46
// input: apps/web/app/(main)/admin/theme/dark-mode/page.tsx b68dc5316288323d64d7c760f5c63de9ece712dcebe1cf1e286a1d794296ec5e
// input: apps/web/app/(main)/admin/theme/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/theme/export/page.tsx fa6f0072013a98c2fbffe7fa1cbfd464605ca0bbda7d73aef582b78b01f987e7
// input: apps/web/app/(main)/admin/theme/fonts/page.tsx 3757ed69cd93cd8f7d2953d493232441b122ca066fca9efd394bd31cc1a7ff18
// input: apps/web/app/(main)/admin/theme/page.tsx ff8c22579bc35b0c2558457246759697a2edea7235ce8bfd052b3da68b64b263
// input: apps/web/app/(main)/admin/theme/presets/page.tsx 27977c82ed218ddbd69f7dc6ff30704cbc884ad609818722f3883dde371184a7
// input: apps/web/app/(main)/admin/ticket-reply/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/ticket/page.tsx f807425aeda07426589b5eab03bd16ceef804cee22f0caf387aff1611aad131b
// input: apps/web/app/(main)/admin/tool/gen/page.tsx 98225fdd5b3f78574f0e2c8ad591ecb53a8b81e2944f24cf9c2387213dc8462b
// input: apps/web/app/(main)/admin/topup-config/page.tsx 066fc725d2e1caebee961852ae683b7f97feb5f8d6cdacae2d092943e83fa5d9
// input: apps/web/app/(main)/admin/unauthorized/page.tsx c98f879f9b195852c297381dbd7ac3c3d5e4b36796bb476099623ef4635266df
// input: apps/web/app/(main)/admin/user-agent-assets/page.tsx 0fe240be5fe71548b44d42baa8a3b906430b49b1005137faf0845012660e4e41
// input: apps/web/app/(main)/admin/user-agent-audio/page.tsx 57a7088072a534a780ae22a0f4ce9ba9cccdc99aba38176802cf876cbace184e
// input: apps/web/app/(main)/admin/user-agent-context/page.tsx feab0b613dadd5e5af48aa1524271b4d47d4beddbf3f1ee512ea2bba7eb32e2e
// input: apps/web/app/(main)/admin/user-agent-image/page.tsx d402f6c2f05c65e365b027f3bdff8ae0b2acad4e85bc43d7f3f7df1039a248db
// input: apps/web/app/(main)/admin/user-margin/page.tsx 7653bf0208c70e157a9242473c2dedb8c2989fbd18cc6bb6d1e3551ac6b45f92
// input: apps/web/app/(main)/admin/user-stat/page.tsx dba968b0233e73b76669d6805352d245e983e0275b14b6978c541c458bc21fb0
// input: apps/web/app/(main)/admin/users/page.tsx 27bf34cf9404040bec3ee23e6572008784b8dc8c8ab97be52ad62cf1cb8931ec
// input: apps/web/app/(main)/admin/video-logs/page.tsx 54abe67fb6c048cc1dcab603de1c3ab2c73768cff17aab0938c7340a5e8000d5
// input: apps/web/app/(main)/admin/vip-enterprise-leads/page.tsx df22cc3e419bd9bbed9850fb545c46e1d5e336b3317035bc250063fb3a3c1070
// input: apps/web/app/(main)/admin/vip-funnel/page.tsx 762f09a0f1fd01cd4518170d8beb6fce41746dfce91bcebc1d5d1f620b79528a
// input: apps/web/app/(main)/admin/visit-tracking/page.tsx 37a7bf74303769a17947f9a5e127c1d387c1be5b74e03b6a810b26e6ca58cece
// input: apps/web/app/(main)/admin/visit-trend/page.tsx dea4ce4c21fadf72d704af90cbf2f2535f2779068f5242020576b4e9638b89bb
// input: apps/web/app/(main)/admin/wallet/page.tsx 2f22ade645bb704bfa7572759caba85ee4c6dff9ce20f4ee12ca548c9a889f25
// input: apps/web/app/(main)/admin/wechat-hub/page.tsx 83b71c39acc048a06165b74a7735c5ac2e50047fea4252db12d2e7634955cffd
// input: apps/web/app/(main)/admin/withdrawal/page.tsx 549f6c6f699502bd0fe07731df9e219520f5d981ca6e5094e525e8ce24923c67
// input: apps/web/app/(main)/admin/workflows/page.tsx f5760edd342f3f76c1cb89766fff87ac9c27c0a30edf9acef6b3ad3585ce9df9
// input: apps/web/app/(main)/admin/zhs-activity/page.tsx 1da0a4907f6d7fe80b287f5b27c6cb3b40c0e462482732e551779f909323b0cb
// input: apps/web/app/(main)/admin/zhs-agent/page.tsx c55dca1e49ca8db482bdbb8ad919381630f7d7fe3993457365cb32c32a25dc75
// input: apps/web/app/(main)/admin/zhs-user/page.tsx 19ca988efab982361fd83ecc543221cc2758fd77fd76c1b00dacd0ba65effcf1
// input: apps/web/app/(main)/admin/zhs/page.tsx 29b6e90ffd96cac1acdc1a20a7d30aa46f1066bbc44dc4e52de6a59b693a57fb
// input: apps/web/app/(main)/agent-canvas/page.tsx 1b33f7ec304881b404c28d68d8c69b41e41d60d3866828ff2c9c2fbe7decb232
// input: apps/web/app/(main)/agent-kanban/page.tsx 407708aa64c2e3312a29b075597f5186a32517d3c250659b2a5c20e08839af12
// input: apps/web/app/(main)/agent-plan/page.tsx b9bfb43736fa7955ec0aef8ff68c5bf1122fd3eedbe520f3e5adac1361974473
// input: apps/web/app/(main)/agent-plan/progress/page.tsx f2702cf76014ed77a27a4d0edf2f23683ce6bb1f0324f9150d4c08fc9aebe5eb
// input: apps/web/app/(main)/agent-runtime/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/agent-step-recorder/page.tsx 9ad75d3f750f88c6e25a4309b8ed82428d96d700b598705e718a5051725ec997
// input: apps/web/app/(main)/agent-teams/page.tsx 747ec529a0b8fd5abe6926b5e3a4acf466c18798d55749dce0dbc937d6a6ca96
// input: apps/web/app/(main)/agent-timeline/page.tsx 96813a67261a05cc62cade330fdd600efc6cf4af4f593d547eb9acee94d30d48
// input: apps/web/app/(main)/agent-workbench/page.tsx f9c9cab70484b33104973c2b7e9348af399bf2dc46b66c1a805ed8012e345e3b
// input: apps/web/app/(main)/agents/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/agents/categories/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/agents/categories/page.tsx 177fcf25215b82e92576fcef217aa5dd0753ca3543f8dc5739b74803c4a75bc5
// input: apps/web/app/(main)/agents/create/page.tsx 3f5eefd4185d5f4f5434135380fac8a06cabdea3b6add9e7c4957251bff19051
// input: apps/web/app/(main)/agents/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/agents/featured/page.tsx b30eeee628835431238e53d3ee536069380c2f0d6a4b106f5271962574c4bab3
// input: apps/web/app/(main)/agents/my/page.tsx 9a473e63d317eabb1815e22f57afa457bf2245269739e340859e7350c05b2bf7
// input: apps/web/app/(main)/agents/page.tsx 5dc6f48313167a0c909132092ba06c24f9153bf4e1b0e3f1701c9304a00d3209
// input: apps/web/app/(main)/agents/stats/page.tsx 043da182b4ea09070a75b466dd1f214409b237c6a37980539a607015e6cde257
// input: apps/web/app/(main)/agreement/[type]/page.tsx 29a3ab633da2d39704e3ffb8ed3108361bbc1dd3c79ee654c6619e23ca0bb01e
// input: apps/web/app/(main)/agreement/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/ai-career/page.tsx 4b82424b9c16a009c6f36f2856907c28c0c385d83201fb146afe5ecfe6fb8162
// input: apps/web/app/(main)/ai-generation/page.tsx 31300a6a58861312b20147157d4587232e851fc9a63c3954e468b2820e4bd4cc
// input: apps/web/app/(main)/ai-generation/video-tasks/page.tsx 95df4e1d606a65cf27215688540ff3fd716ee4018553f402a014c0038ffb0cf2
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
// input: apps/web/app/(main)/api-test/page.tsx 20bb888e8f0a39ae536d8ef7fda1db48ad949dff484725b8362b8eb08e84b490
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
// input: apps/web/app/(main)/articles/hot/page.tsx 1e3e95045769fcbc84b11c3ec5a66cabd9366b84a951a2d83494cb23c03c68c9
// input: apps/web/app/(main)/articles/page.tsx 1a337270ada1b67a2445f2b4d2c3e053db75d4daf06962744f9b60616d77607d
// input: apps/web/app/(main)/artifacts/page.tsx 4c46e346d1244aef54ab5c90fbd97bb05af9ac9cf9854488b3656ba0d1460a39
// input: apps/web/app/(main)/ask/page.tsx 78a7b752303eaca2fbdc8d28229eb7f3def29c9cf10b8c15119d06d5d05301d2
// input: apps/web/app/(main)/asks/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/asks/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/asks/edit/page.tsx e6052dc211b4508bc07cfa9c328f0aaada03c71a51e2e1f2a0ca96cb464ea6d7
// input: apps/web/app/(main)/asks/page.tsx 49cb2a46c07601b41c56060e6e8f1666391b9cb72fa63abededa096d341d01e7
// input: apps/web/app/(main)/assets/page.tsx c087911b9f18b040448fe29b242dfdf6848d8d80fb63bf27054b0bbf403623a3
// input: apps/web/app/(main)/automations/page.tsx aa077b1ad3d34b365f6ec401c3bd1741ac6436417bec9f25d9cd7428b5a82c2e
// input: apps/web/app/(main)/available-channels/page.tsx d0f2f3006c18ddbf8bf97b97786b224e4c3135e7f33d9642a33df88d92c92eae
// input: apps/web/app/(main)/bi-dashboard/page.tsx 504fe2d44b0c927cb7fe34c58094058c8d3a1dea5c6ddc59848bb3b355db345a
// input: apps/web/app/(main)/blog/[slug]/page.tsx 007b5b726409b647f54565336c04a83314dfa875417ba3e6af5db27622ce60d7
// input: apps/web/app/(main)/blog/page.tsx 825bb9f63ed44580b9e8c99ea906d4a18e076cce74bafbc089bf1c26167dbe2f
// input: apps/web/app/(main)/boot-status/page.tsx 6e2ba9338b92f9194353878dfea9ad46c3379be41e465b89d8d5fe1bc3cb50b2
// input: apps/web/app/(main)/business-card/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/business-card/favorites/page.tsx 53b5c04e310e691bebbdbb0d5780fba21e715b1943f9fc8a114520e1c479004b
// input: apps/web/app/(main)/business-card/page.tsx e9e7db71ae713999eb88536814ef65155932d34af0fd1f37e879ccf8605a7f40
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
// input: apps/web/app/(main)/checkin/page.tsx 27fe96ba0e55e063645c23b36a1bc25d4929ec72e12a58ff7a38a2c439881cdf
// input: apps/web/app/(main)/circles/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/circles/page.tsx f980ec0748d352acc3b396335c5a7cd102bfd95666ee47ba2263806b3640099a
// input: apps/web/app/(main)/circles/post/page.tsx 77f0904efa7ac0bf12abc54aa80044b8fb46a7a41b2cf1ca3f81d1615c9ade43
// input: apps/web/app/(main)/cloud-agent/page.tsx 5270af71c5aba1125d5b3f1ec0252811aea8ba7ce2770646f1e361b409d47583
// input: apps/web/app/(main)/cloud-run/page.tsx 65a87fb774dab7630d9048026d61d565ae26c592a6205c72d94902156bdea826
// input: apps/web/app/(main)/comments/page.tsx 29af2bf8480a1eff4bab355c100a3600325ffd5f82a3896af3f6a382c84a2842
// input: apps/web/app/(main)/commission/plan/page.tsx d57f698cb2f88965d4a1113bff258aa62570e33df89c6645f837c3f8a9568c4e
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
// input: apps/web/app/(main)/compare/page.tsx 7a2e32b41a8f1006d9776dc96169bccdf512a4cbb9c8058c8e3b3ec669ad3763
// input: apps/web/app/(main)/computer-use/page.tsx dc9dee9a5ea7fb944be5a290dd1821d2d3df9f578774c6f9964f1165f5ec5d3e
// input: apps/web/app/(main)/connectors/page.tsx dd7e031cbc4e258dbf377077f0125d2e5f7b8a62e072d1d3f8af26b2fbe90e2d
// input: apps/web/app/(main)/contact/page.tsx 654811cb1544d08ae8f4a3d9e599127573c40773c83221dbd037a29e4ffe361a
// input: apps/web/app/(main)/context-compaction/page.tsx 330015f020d2f46c70515de23b59db9dd5148152d80734566d29b37edc3bc21c
// input: apps/web/app/(main)/context/compression/page.tsx 1a78d087ed1d008d77e60a9f0a720ba64667fc7d275d5a09f00e1a167d95ceb6
// input: apps/web/app/(main)/context/mentions/page.tsx 2c7300e920b2884c74d547168ca505cd9f3aee0e6d053229ff10c0e2b2a94610
// input: apps/web/app/(main)/context/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/context/visualization/page.tsx a03c3438956bd0c37cc94d2ab04fa3ee98e1482326f43bd510a233d868b9eb5c
// input: apps/web/app/(main)/cost-dashboard/page.tsx 6415935f2f0f39215f1dbd5712ab117457899712b7977aa1cffbae044e6aa502
// input: apps/web/app/(main)/dashboard/page.tsx a56ca1217412745bd3553bdc4956304e1aec79abd556f3a3fc4e48eb4253aecc
// input: apps/web/app/(main)/deep-research/page.tsx 2076d9cf2ebec3a4b30cbe03a68febae38aed78b02db050b3854821a6ce7f9d8
// input: apps/web/app/(main)/design-system/page.tsx e2a38caae54802fe2145bc39ce0878275686ad755931024b87ba6f4dee417e97
// input: apps/web/app/(main)/design/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/developer/api-docs/page.tsx 35fe16a9d52df79d3b41dd1ae09b6d58adda3ce71d44a8b7994cace5f30620f2
// input: apps/web/app/(main)/developer/billing/page.tsx 59866e9053e31c4d6a066cea3510c9237878f8cf020080e75a880c4b9b631b2b
// input: apps/web/app/(main)/developer/capabilities/page.tsx 408bb101025192ac59d591272fed30fefe5ae11f401e1abf500ae39deb432039
// input: apps/web/app/(main)/developer/conversations/page.tsx 5c751fbb55fd3b87269708d03d5d707537ca977bc8ce9f10388fc696e31ec22a
// input: apps/web/app/(main)/developer/enterprise/page.tsx c3ed1280a8cf982c53600aeb5e4f90d6ac7a0ceb35dc5d1e2d88729dfe973f21
// input: apps/web/app/(main)/developer/error-codes/page.tsx d9e553018d8c80277a9c78081d06fb82cb55f94dc86200919e5789bbf26131e8
// input: apps/web/app/(main)/developer/ide/page.tsx 42c29f8d9fd8d46fec00270e1d6fbc4a7b7d6343c38b32df070b640bcb9fbe1a
// input: apps/web/app/(main)/developer/keys/page.tsx 8bf0974f97e53ca84fc5573315e81d69eb29e34fa3d929409fd1c68f77a3b0c4
// input: apps/web/app/(main)/developer/limits/page.tsx 5dc8f7817b66e5d0889bb15bc44b47328822197b8d5275972a8564f508a4807a
// input: apps/web/app/(main)/developer/logs/page.tsx 1ad7566d0df052ab98be3b736a195e106c57e3a2421b7597c12220b9751b0aff
// input: apps/web/app/(main)/developer/notifications/page.tsx bbfa0a0340b476f1d6d10afafd7958321a225ee7c9fad291b12e5b1bc332d8a9
// input: apps/web/app/(main)/developer/page.tsx f47c83d9984f4fc53b420df23799c705fb57b30bb004f42c02de6ef8eac6348b
// input: apps/web/app/(main)/developer/pricing/page.tsx 98ff5a53b9448a91c64ec733e291aea8f124e35458fba949d11d8ac943aa1b42
// input: apps/web/app/(main)/developer/relay/benefits/page.tsx 24ffa2a129d3e5eff51c11fc4d4ccb08db848a9b49808b32d02f849b45190226
// input: apps/web/app/(main)/developer/relay/keys/page.tsx 9a206eeb54cfb276a41fbb67e07f25bd44904f4c2842f533e8ceae16d50ac6d5
// input: apps/web/app/(main)/developer/relay/page.tsx 7e514013d88cf4171a0c2723e4e8a2257c8d766994d4f0471d613f878fa659f1
// input: apps/web/app/(main)/developer/relay/subscriptions/page.tsx abaeb327606e2686b812914d42580a1e968202169365209b5ab26b6a42f7f5b2
// input: apps/web/app/(main)/developer/relay/usage/page.tsx a3feba28b60c1e5f80ea4b6e58d752bb74a47eb06046967e10caee50d38b00dd
// input: apps/web/app/(main)/developer/sandbox/page.tsx 5fe12fc2152b9a324333b93e915264751f24aa5614fa0c324ef0c254058a6a3f
// input: apps/web/app/(main)/developer/settings/page.tsx 0a5f326eb02226fa08f504808a7fa356c432500273efd0efb3688fc3f480b468
// input: apps/web/app/(main)/developer/subscription/page.tsx 7a4135984262809d04dc9323852a355a5daaa48fb116cc32c672cdaf3d1b39bd
// input: apps/web/app/(main)/developer/team/page.tsx 4285778e1b2f0bbc474fc83805e0070cf3507c19ebecf9ef6f0c15c5d2458d32
// input: apps/web/app/(main)/developer/versions/page.tsx 935d7e9ef984dfcae0c82a035c4a1389666705807357ae33eb49619a56c4d189
// input: apps/web/app/(main)/developer/webhooks/page.tsx c90b8493224dd2b5f6b942c68d5fed14f0aba4366e604d510688ebbdbed4f0c9
// input: apps/web/app/(main)/developers/page.tsx 910d713d01c9003a601923727cbb3524fe7f344276d7b4f61615d4f921873cca
// input: apps/web/app/(main)/distribution/commission/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/distribution/company/page.tsx b68c307198253f13b02dc923180079440c08f2b84144161b41a87926c06cee6a
// input: apps/web/app/(main)/distribution/orders/page.tsx 69128b907af1232819585b00bcf2595ca414fdb9ee9c4b146680ea85755c7780
// input: apps/web/app/(main)/distribution/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/distribution/referrer/page.tsx 727c6d3cc809cfa5c34f98358dca5c949dd7b93b74b15817328a3aeed136f810
// input: apps/web/app/(main)/distribution/team/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/distribution/team/page.tsx 2297139307a62069275258a590547496eb9a09c1c875bc99d9aba50c0a2c7085
// input: apps/web/app/(main)/distribution/token/page.tsx 3291650ad62b653b009ebe6e940699ca64af2e26b56a6a7ef89231fad0a794e9
// input: apps/web/app/(main)/distribution/withdraw/page.tsx e0d2a95bbe53efe49574052317d3222b4836c53cca771d3944335f88dbc036a8
// input: apps/web/app/(main)/distribution/withdraw/records/page.tsx 7565a6ff222de6de9a4f616e7bc3907b99a9e2117d51377cd8928dbccea81464
// input: apps/web/app/(main)/docs/[slug]/page.tsx d9e39fe33ef0fb967b1a6d248330be44f86ef1f4383ea8eeff3e6596d4f58284
// input: apps/web/app/(main)/docs/agent/page.tsx 8aff347e90026ffa3708f687b1c1a198d4be2a733b266d9ca99b36aec27be893
// input: apps/web/app/(main)/docs/api/page.tsx 0717a0f95b2b3b5ab433491d920caf6a7453d6225624ba626792797d9487557e
// input: apps/web/app/(main)/docs/manual/account/page.tsx df195429c2b2fe9982341b098b73782702ebffaf14a2a9df541d8316b0c18386
// input: apps/web/app/(main)/docs/manual/agent/page.tsx 26eab889663ed254b1b0f9db8321758258e6a88cd98094e19bbff981c0095141
// input: apps/web/app/(main)/docs/manual/ai-chat/page.tsx a8b4e1aff36ef6913acb11699061ef5ead17bf8a0ec9ed433f163cdcc48716fc
// input: apps/web/app/(main)/docs/manual/billing/page.tsx 31071ecc1daeb72dfb200610c30f53c868153b46a267287673e2719e4d4daebc
// input: apps/web/app/(main)/docs/manual/developer-access/page.tsx 37461ffa227a0e7270db3d15a5025fa979995d6f8a0b5c01b7d365fe2d107d9e
// input: apps/web/app/(main)/docs/manual/faq/page.tsx ba9dad8be3533b135bde3334f2551826292cd22d2378165dc085363c928912de
// input: apps/web/app/(main)/docs/manual/getting-started/page.tsx 4a466701d5c1344f91da76fddf2fbc1da62420f26633fd49e619a4935ee26b34
// input: apps/web/app/(main)/docs/manual/knowledge-base/page.tsx 6cc3493071f5639b5281ad2ce4679a55d6df1eb3280f793c7074cbbc002496a9
// input: apps/web/app/(main)/docs/manual/page.tsx 94a9410815adbc55bdd1e5148b1c85848db1a12df82284df3bcbbcd78a47070d
// input: apps/web/app/(main)/docs/mcp/page.tsx 6a21eedd49ea3305ffe071378e3266b181af8983498f1c917ea4819d3f3e1503
// input: apps/web/app/(main)/docs/models/page.tsx b87a0a4ccce0bd8a58381371f60f7545caf894b67ec775ef0aa0cf3e4fc83d45
// input: apps/web/app/(main)/docs/page.tsx 8c18920114ec6efedb68c95c50b3936d77f335c6021d3994602ee5bb7f7f19be
// input: apps/web/app/(main)/docs/quickstart/page.tsx 8d0f6409e119047fee1160be282f9d9294f2412317ff2ada72902952054509e4
// input: apps/web/app/(main)/docs/rag/page.tsx 67936dae81a9af3a0897e37b9a5d7b4f50041a0008426fbab41072bc7498a5d0
// input: apps/web/app/(main)/docs/self-host/page.tsx 7686821a4ae20dfb2f6978d8d3add3940f538e6d88231b3e6572a06880f8a5ac
// input: apps/web/app/(main)/docs/team/page.tsx c1b39cf9bbd7eb9ae8dfe744f402d8eb245c088afa8c40971d49778c0fd481cb
// input: apps/web/app/(main)/docs/workflow/page.tsx 5d3611e614d7f4be9676ac197922118d445f37de57ae06bd78dc7461c3f8c28c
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
// input: apps/web/app/(main)/drama/page.tsx cd42181f4b6e729aa675278003c5309d9a43517cb84cb57e3671f7dda506f057
// input: apps/web/app/(main)/earnings/page.tsx e1eab03ece999ba57ce4cd511e74fa91f7782c8a9512c48c80fea6a38f7c4a05
// input: apps/web/app/(main)/ecosystem/connectors/[key]/page.tsx 649921ad90ae634ad73229afb80fd2e9f17130909500ab42f6e4478b3b8399d9
// input: apps/web/app/(main)/ecosystem/expert-packs/[slug]/page.tsx 098fab45a09bd2cf6ceecccf47cef0ed94dff9daa2efc87dc98ee3ec6ba51d7d
// input: apps/web/app/(main)/ecosystem/expert-packs/page.tsx b3874012bca5399c92bc75fb664ca004babb2448ab83f7853548e1aede67dec7
// input: apps/web/app/(main)/ecosystem/page.tsx 304843efa248b37a3b20428ca6babdca49ddb82aa8dbd38c81900ca92f28667b
// input: apps/web/app/(main)/edu-ai/aigc-tools/page.tsx 8ce4f7eebdf484f67ac6b383533b1c958e05f4aa080c87f442638c1f9fde8e8b
// input: apps/web/app/(main)/edu-ai/certification/page.tsx e8f158ad1a096a14ea43fbaef10ebd54acf88e267bc45a7813fafa165f8e89fb
// input: apps/web/app/(main)/edu-ai/courses/page.tsx a894c788ef6b2c69d2b0decd87efed4709af4e73389c8cfc9c7456142786e9b8
// input: apps/web/app/(main)/edu-ai/map/page.tsx c9bc91b27f6b3cdc887f03db20eb1ac3be030fd6da83be49adbc50cfaf9c257b
// input: apps/web/app/(main)/edu-ai/marking/page.tsx e7d5915d66188cb7e6b6e408254d7e645177cb53c560ab013900a14bba0fc233
// input: apps/web/app/(main)/edu-ai/outbound/page.tsx b75dd60bd113be389e255e3316c3b1c0205e565809f600b091372b900bdb5737
// input: apps/web/app/(main)/edu-ai/page.tsx b9b0cda9b604916f23f82f1b13c0f5e8d93ba97624e5b111f7b0cf524aa47a2f
// input: apps/web/app/(main)/edu-ai/policy/page.tsx 3d3be2560192124e0b81ee692d87961ddaf77b8018e555877426342767527607
// input: apps/web/app/(main)/edu-ai/tbox/page.tsx e3d2344e7872fc364d3de713572f7a7319a6b2e565b8669716338a00224def0f
// input: apps/web/app/(main)/edu-ai/video-compose/page.tsx 5c40267c10115f169e8511dd610b4e831dc6b275af1fe65467a072db03a6d52e
// input: apps/web/app/(main)/edu-ai/voice/page.tsx 9f314dc581e4e7cb57528f2f799f41bd53106a4db58bea05ed7b59f8c69fd1f7
// input: apps/web/app/(main)/edu-points/page.tsx e2cf6b45ce877530f93e0ee54d5ff24b24c34cda0b48427c8a6aec6abb8c8279
// input: apps/web/app/(main)/edu/attendance/page.tsx 641d6e7944597cf19f12e1971656f477fff45be919c42edc21cc48ad553f9d6e
// input: apps/web/app/(main)/edu/certificates/[id]/page.tsx 30c76c078af2e8d4b7be7c0b2bc032d8e6bef02caa9c6852d6bdd187dc173fcb
// input: apps/web/app/(main)/edu/certificates/page.tsx 3a7473e58a392315a9e559d65d8a516b4fec7a7a27aca4249ea907309a165554
// input: apps/web/app/(main)/edu/courses/[id]/learn/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/edu/courses/[id]/page.tsx 3e8b1025fc51b722335ad922830d0eb9363a75759bf9b11aafbf7cb5db4704be
// input: apps/web/app/(main)/edu/courses/page.tsx 85a8f858c53077a481e8a11de4c70ed968b6e717af84f4558d122cd2bb86ec9c
// input: apps/web/app/(main)/edu/dashboard/page.tsx 6d1f42d09f355f8d80178bf67742811937729451ab6e03616d95e5e72c5d9769
// input: apps/web/app/(main)/edu/edu-management/attendance/page.tsx ee249673237ea43b362e64ac999eea54c1e170455eb5433939a3fc06835a38ad
// input: apps/web/app/(main)/edu/edu-management/enrollment/page.tsx 34eb0804ce034a5460414e07d996830e76008f59ac0500246b111275a32da63a
// input: apps/web/app/(main)/edu/edu-management/finance/page.tsx 9c6d1242db478c701857e2fbee55c3ca57a02941690e97f52c75b63e577c30d9
// input: apps/web/app/(main)/edu/edu-management/grades/page.tsx 995cbff800387b67319592f4b6ef107859ff49a08f1e944bf8092c45c8d557c7
// input: apps/web/app/(main)/edu/edu-management/grades/trend/[studentId]/page.tsx bc6a04718ae14638d59ed11026b720cb0706d9b6b1009a08362b9486c21ff94a
// input: apps/web/app/(main)/edu/edu-management/history/page.tsx 85a747cbb1fbb3a6c2e0b5ecbcca7e7fc926c701c97375e357c51c9291dd91fd
// input: apps/web/app/(main)/edu/edu-management/homework/page.tsx 8a544efa39c6f7c569f8ebba0a92c54a670ad7c29bb295ef6c88698a9a29dfba
// input: apps/web/app/(main)/edu/edu-management/meal/page.tsx 8b91b24718e482c026e8a5129714ebcc9448b7b7fe769fefd367b749d8e00cb9
// input: apps/web/app/(main)/edu/edu-management/procurement/page.tsx 41e741db565702650780fbfbba34ee1b4e22e5fbe5cb12ad2971bb62137df4df
// input: apps/web/app/(main)/edu/edu-management/schedule/page.tsx 72a31a282ba424a2cce59472db5698470d9c7712ef064c4239bb32113969c86a
// input: apps/web/app/(main)/edu/edu-management/scheduling/page.tsx 5ee1d0f6e76fb0e6bd806814d02a02d914c30a18f754e2def172d3c39a856864
// input: apps/web/app/(main)/edu/edu-management/study-plan/page.tsx a694a3bcf917afe21dab9bf015fcc45374464695a31d9812080d144a00503899
// input: apps/web/app/(main)/edu/exam/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/edu/exam/[id]/result/page.tsx fd23d193dee43ff51841125e799a6c64265e22b0499200947c6404d12b2e2954
// input: apps/web/app/(main)/edu/exam/page.tsx 7d971018474f17bf3d99fd1eb47cfee5e499183596a419c21139a9ba063560cb
// input: apps/web/app/(main)/edu/notes/page.tsx ffe277d7267e8230da767554ef6abebd4fd786fc811dd5c15cd52299b434d467
// input: apps/web/app/(main)/edu/page.tsx 5676e95679d2502f6cd77fd60b3b482af8b4cd19de696436b62fb18f3c71c222
// input: apps/web/app/(main)/edu/parent/bind/page.tsx db76471b2d519903c05b3139f76ba800252b1bd3123f1268e23ac00beb799a55
// input: apps/web/app/(main)/edu/parent/children/[childId]/attendance/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/courses/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/grades/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/meals/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/study-plans/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/page.tsx e6564d8463064d05c9b5bbf9dd4b8935628bf67f4821056918bc8e1c32ddbb0f
// input: apps/web/app/(main)/edu/progress/page.tsx 16b07ec030249e865848a7e7e4f5d0913ca9e059cc8a0eaf952f8f089d085939
// input: apps/web/app/(main)/edu/qa/page.tsx af31cbb235e403966b0d64a7a376dbaeaad1478e3db36fd15731d69af1e1e628
// input: apps/web/app/(main)/edu/schedule/page.tsx 4247b7897c8b143d59c29987ca61abe569217df139fe4bf7b011354d2ebb0a2b
// input: apps/web/app/(main)/edu/shop/page.tsx fa613f7940b3ad416e9641f2d29bd74f65fe480cc620927e30ca038c374c3d02
// input: apps/web/app/(main)/en/use-cases/ai-design/page.tsx ee9a755b291d34167d0c3ac7542ac4221c2d84de361c46a25c6aa4e31697f4ef
// input: apps/web/app/(main)/en/use-cases/ai-edu/page.tsx 70423f2c9db8aabc2502972fc52e3c55c164095dc58b04d76b3e68e947d16cc3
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
// input: apps/web/app/(main)/favorites/page.tsx 4d8355569eb17a963fdd25f230b4e77fdaf8e5f3448e2d2ffcc9f470d7e86626
// input: apps/web/app/(main)/feature-center/agents/page.tsx fc6aad12fcff27623de5d6f703902c4a394f010d071e16b39642a11bcfcf289b
// input: apps/web/app/(main)/feature-center/apis/page.tsx efc325d14fc2e3681da7e1d92013beb70578462df6d3f56f2e2d6a0236694b92
// input: apps/web/app/(main)/feature-center/documents/page.tsx f27775b20c42b9545cae05164669492ae4d220db2293b5dce5e8ed6b74cfb94e
// input: apps/web/app/(main)/feature-center/models/page.tsx 624e9775591bb4a7d4c6409b9de6e9484c8ed68cf414b4714388aed333c07ee0
// input: apps/web/app/(main)/feature-center/page.tsx c704242f29acbbcb2f0e16cc4e90dbac5ee7b0e59295821bcec0ec303f1f2608
// input: apps/web/app/(main)/feature-center/sdks/page.tsx 7cfc6cf16c90fdc2655b0857573fd76fa7291a964a8ede5f3c37163a738bc483
// input: apps/web/app/(main)/feedback/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/feedback/page.tsx c026d042d05a466efcb4d4bbebffdc574492082a196ed732d694089119db07df
// input: apps/web/app/(main)/figma-import/page.tsx 497ee9f993a116607b453d06ceef637e5326ff2e41696eb2c709003035b91fee
// input: apps/web/app/(main)/finance-ai/page.tsx 884bbe6cf933645f43c4adc159c29cc6c821a0ce9ded172faaacfd4950c8a455
// input: apps/web/app/(main)/following/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/forge/page.tsx 7b05f60073b392be808c4e3dca7f5fe7b819376868f20d474a286a8f58090a32
// input: apps/web/app/(main)/free-ai/page.tsx de2907f2cfaad64da303f1ecca412a2f86dfd7a5674192004a0c26490cc13ffa
// input: apps/web/app/(main)/fund-data/page.tsx 5f166d4d382f1814bd457e9628e5bddb3f0bf3a46fed95e588e7fec85c07ccdb
// input: apps/web/app/(main)/groups/page.tsx e45c9487f368eb29b2cd6a078eb5df43c6d831a0b267a5df950f0c387d9f777f
// input: apps/web/app/(main)/help/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/help/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/home/page.tsx 04f64342404a869aad4a01b1f8435b94f76955656015921e5d68371a9ac0e9b6
// input: apps/web/app/(main)/hooks/page.tsx 941a8f9141ff61dbb9e06f386fdca2df8b05a4f57d16bd550605b5725bd1e48a
// input: apps/web/app/(main)/hr/my-attendance/page.tsx 932c7d4a4612502fb260fe62b18d81e584adf22d8f5c14e006e51b1eedf71f40
// input: apps/web/app/(main)/hr/my-expense/page.tsx 7d75edfe674d34f1b9956ad51e81b720051a8f5aabc997dfba17a7ecfd3bb207
// input: apps/web/app/(main)/hr/my-leave/page.tsx a14349446a4624c56f776233323e97e57d1d631a9528486097d3deb7ab93af5d
// input: apps/web/app/(main)/hr/my-payroll/page.tsx 2b7c20d9344751f86eb705ff950a674363a806bb06c78b511ca9d8baa5c246a4
// input: apps/web/app/(main)/hr/my-perf/page.tsx eb0e09ae97b697ceb1c945dc30d541d78b395b1902a3412602cb5a4f127b123c
// input: apps/web/app/(main)/hr/my-training/page.tsx dd74c69694a74d03cdb73be6e1d12f08c59ce737eb0ce3198cec73006260dc6f
// input: apps/web/app/(main)/image-gen/favorites/page.tsx 423d093c84d1609bb592b726be3cabb08540e9166f6b168ded6a43b396771066
// input: apps/web/app/(main)/image-gen/gallery/page.tsx 1160458feff80ec6d7b41cef6833cdc3794191fb1bfcd70bf68694753bc59380
// input: apps/web/app/(main)/image-gen/history/page.tsx 430d4e8e398eb0f9bde7c8974001e2c18875e8118bbb784003039318a242dde3
// input: apps/web/app/(main)/image-gen/page.tsx b6990a7fcb53952a8af89b0fac356974029e7fb5a10822b94c58518e1e3290db
// input: apps/web/app/(main)/image-gen/templates/page.tsx 60a106a9c8b8cea534901c46f0d970c7eb90416a70043ed5d05ef15ce6814dea
// input: apps/web/app/(main)/invitations/page.tsx 9d17050e9d17b5b434f374b3883234c1bf3be3f046d3afd749638ce89d151343
// input: apps/web/app/(main)/invoices/page.tsx 308d4d880f67fd68329aacc33fdfad1a34d6c37fc67b75b69dd9669ccf1a54be
// input: apps/web/app/(main)/ja/use-cases/ai-design/page.tsx 4fb48c644d7e7d0c4dd103d40668d2f53bb861fb0b0f0d4d3b7887021e360404
// input: apps/web/app/(main)/ja/use-cases/ai-edu/page.tsx af1c4727da46ee11948d2b6111d053cc3907ced4bf2b2b27d9d8a60885e36abf
// input: apps/web/app/(main)/ja/use-cases/ai-marketing/page.tsx 57868d43f15a31640812895de39d376c5f47c47a293fb81f697c58351e4844ea
// input: apps/web/app/(main)/ja/use-cases/ai-research/page.tsx 117f9cb1634af7929cfd01ef808c7efa324d662e3f17bf93a97b6f48f0d513fd
// input: apps/web/app/(main)/ja/use-cases/ai-translation/page.tsx f03c4e7e2782a2b8061ae7641bbb35477642d9987a45479966fa4c80f48008f3
// input: apps/web/app/(main)/knowledge-base/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-base/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-base/edit/page.tsx c370d42cff105331e91683104702d03bacf7fb2b933f8d3189ef4b6d6292ae75
// input: apps/web/app/(main)/knowledge-base/page.tsx 69b1d71f2a381bb977c65ab0091fbf0a63a3a9ffdb83bedf410d5106a9214329
// input: apps/web/app/(main)/knowledge-base/search/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/knowledge-cards/page.tsx 87f07e5fa5fabd0562d1195506a399c70373816f0756b04a493ba7be8a369e94
// input: apps/web/app/(main)/knowledge-graph/page.tsx 54f622eb6a21f9bf56084dce70f18ba337445c4cc1f7b9361b2424d637445df8
// input: apps/web/app/(main)/knowledge-planet/page.tsx df1f6d679da4e2ac65b411774a327fc40dc9b38378e8e2fbd558f9dd5990c65d
// input: apps/web/app/(main)/knowledge-rag/[id]/chunks/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-rag/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-rag/manage/page.tsx 9723124bb2e90249709b095c9d7b75a8ea0e1a8c64830673031da9c275a060e3
// input: apps/web/app/(main)/knowledge-rag/page.tsx 6a48d3102453746911e51e488d17e25f9b2cd336f54aea1abf8a528b05e348d4
// input: apps/web/app/(main)/knowledge/page.tsx 97c5d6e487462da24ba0d976fd85a9360ef9b9569440160b098caa1dd1a4e185
// input: apps/web/app/(main)/ko/use-cases/ai-design/page.tsx ff4d046f9c151d2d28f550f14d3f4e093f8ad3f94dc43dc046f34189c2c0ad4c
// input: apps/web/app/(main)/ko/use-cases/ai-edu/page.tsx 16130ac15c198c350307da593183733934099c116638e325cd32dfbf42da54f5
// input: apps/web/app/(main)/ko/use-cases/ai-marketing/page.tsx 01691947c725e705a3b0351e7b462c572102ce8eb4991aedd8fb8e2b4e4654a7
// input: apps/web/app/(main)/ko/use-cases/ai-research/page.tsx eb42800b8afd9440d2242aeaba31956cd543afca02260f1e837840fd43ef8794
// input: apps/web/app/(main)/ko/use-cases/ai-translation/page.tsx a82b54535577de04003533435641797db690aa6e0c1edf2be2aa1d6026c28a3e
// input: apps/web/app/(main)/learn/[id]/homework/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/[id]/rate/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/buyconfirm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/learn/map/page.tsx fe98fa53f48573d7719e5e362125c0d992a06f7bcfa3526642012710ecd249f9
// input: apps/web/app/(main)/learn/page.tsx b8167ae2282cce51ae898c91e9e3282d39f63b3b7f6fdc057507edd86bf77a7d
// input: apps/web/app/(main)/learn/payment/confirm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/learn/review/page.tsx 207c7534a8be0fe25b49e10be335c5edda397e4d592e36c9bcebeecd0040bbd3
// input: apps/web/app/(main)/learn/topic/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/topic/page.tsx b5de1a96732306a8fe17992a46f4f473ed52015a0e7af4c2acba49fd16a595da
// input: apps/web/app/(main)/lecturers/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/lecturers/page.tsx bb486eb13eb64c7e0fe47b0edb5e126b791234ef5d2528a812936d27f1f0b50f
// input: apps/web/app/(main)/legal/service-specific-terms/page.tsx 32c70ee8c0eb93916118c1cb67050a766c32f0ae86b703afb2ebaf2a5c51e187
// input: apps/web/app/(main)/legal/supported-regions/page.tsx 69e4af9dda1fb56fa42e007caac458a15fd3d5390560f332b12377cb4769303d
// input: apps/web/app/(main)/legal/terms/page.tsx b4536b1cdb949410cdbb8601c615bb979693f50b7c6eb60b275001dadc35cc3a
// input: apps/web/app/(main)/legal/usage-policy/page.tsx 5ee054547344e87d802681d3e6703ae483712e0bc179e734d7383e66aa13f6b4
// input: apps/web/app/(main)/letters/page.tsx b88fa08bd4cd9f86fc476f889127b3b3cf906c024e5e463eba0f6d0136c0ed19
// input: apps/web/app/(main)/live/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/live/[id]/play/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/live/host/page.tsx 9cb4b50abafc2b7417fd99d014b2aa965f7a60d5d5195a760925e8c303e32c64
// input: apps/web/app/(main)/live/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/master/agents/page.tsx 5c7d7e0b01b02cd8f31c0c5994c116f2ec57bcf4750e3cc5b59fbc1087494de5
// input: apps/web/app/(main)/master/approvals/page.tsx a6b528253e38766741e0e7f845b9c9222a865721c6ae422eb4ecd9d42158aba0
// input: apps/web/app/(main)/master/page.tsx 5208f5843e622cfa445f48ffec91f5c3c3743e6c0816d7a1562d65d3d93b4ad4
// input: apps/web/app/(main)/master/tasks/page.tsx 7b97e270addcc60d96d320c46575a3f1f2899e3bddab57a07a157f181445bc49
// input: apps/web/app/(main)/mcp-projects/page.tsx b1fe1e3eaa1bae52977cddcfc6a624ddb21cd2e0234c283bf05b7185df5e1451
// input: apps/web/app/(main)/mcp-store/page.tsx 9eef5040f103a881b79a3ef546bcc1418cd6e88d90f8a836ac9ecc0134d485a6
// input: apps/web/app/(main)/media-tasks/page.tsx 6fedd2fcabb8c653c91a8837e54dcf84c18c2191c2ac16d144acffdf44126e5f
// input: apps/web/app/(main)/member/addresses/page.tsx fc3de69de72338ed628af525e49d3c32369fd7706975effa07adf9d7be08ddfe
// input: apps/web/app/(main)/member/benefits/page.tsx 3b478b8603964f68f8d5383fc10fc7485e26a09bcba87b7626b1b19e00a30b81
// input: apps/web/app/(main)/member/coupons/page.tsx 59cfb7f638431c6762d78e53f7ecad84f0df9632aeeaaa29b22f0b3a6b93d44c
// input: apps/web/app/(main)/member/dashboard/page.tsx 23c90c18230bc6d287e7af274004adaa0612dd3c33633aba298cb71e305ef496
// input: apps/web/app/(main)/member/exam/record/page.tsx 98b7d6b0a642043e2f151286fc0c0403edbfc6a47ae72abf9641a1fc5834bb95
// input: apps/web/app/(main)/member/exam/sign-up/page.tsx 4129f45531e8975b3e5eaa086a338161f016a75e30445c223d5aaea11b6036e1
// input: apps/web/app/(main)/member/favorites/page.tsx 7b6f01703c80615a15188f76e5ff9c1ac00bd13e30f25414d645cd83f1d71791
// input: apps/web/app/(main)/member/feedback/page.tsx bb4c93f203ad36e60bbf90dca0ba63a557e4f8d25a73f6e6125d843655638af4
// input: apps/web/app/(main)/member/help/page.tsx 00bb78b4362b80e73e48e01e58f5d465cba4fbd80fe7a816eceb67a6f4741f3e
// input: apps/web/app/(main)/member/history/page.tsx ab2065350d5aaad0a661d4d8b26992b1d405b562125aa9d6d057b6953b84dcd3
// input: apps/web/app/(main)/member/page.tsx 2ec34f6d459cd8edd9922fe77f8e3564dc33c57e44abc0508bdc5a724afa498e
// input: apps/web/app/(main)/member/settings/page.tsx 76f301751744d6611d2bb68178589fa33e88ce325c7cc8c39c62821bbc339562
// input: apps/web/app/(main)/members/page.tsx dd7ecafa52a4019314119737672cb22433af4d39ef93ffb8df5501f01d541e4c
// input: apps/web/app/(main)/memory-manager/page.tsx dea0dd6c35fc4d598b8533f7094b419757b8a951d6a9972ef0c6c1435f4ca062
// input: apps/web/app/(main)/memory/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/memory/new/page.tsx 4e2755899b5a66a4e151a2175a76e77068c7b94b768182511e502889927efb50
// input: apps/web/app/(main)/memory/page.tsx 711cd318c43b0e81eecbc53bce14b5d4f0a0c7f3eba82503713eb0e48c75a300
// input: apps/web/app/(main)/memory/scope/[scope]/page.tsx d3cf5def475b03c0fd96f57fa00a6557e248e9439786c0875dad1c82b69d41fa
// input: apps/web/app/(main)/messages/[type]/page.tsx 749b9152f64d21ebf7c802ace8b671b09134fe44726fc2185d6e5825369c25e2
// input: apps/web/app/(main)/messages/page.tsx 99330cdb8f783573854dc167c8b6e8f9c2b730cebc14844b3c49e988f9998f1b
// input: apps/web/app/(main)/mobile-dashboard/page.tsx f842ccb24512e07fcec014c94c08af18d0eeb34b699579956b0202688479c55d
// input: apps/web/app/(main)/models-pricing/page.tsx 7bfedb93e3f97f73026fb23da0e4eac53fed9c6d1065c1bf2c70c5adcd7101d4
// input: apps/web/app/(main)/models/api-docs/page.tsx e56bd4f3556a410e724bd7c542b01a023a3e58d322e1599c66bcff8ee9e37306
// input: apps/web/app/(main)/models/billing/page.tsx 7b74d5058384a78b8ec83f7e9a17f2dd6cbcbafc6cf2045108960f994f002822
// input: apps/web/app/(main)/models/channels/page.tsx 594ff458d743e9332b9b904df359a6edae2ca93c0b9b46f57432bc11d1e2272f
// input: apps/web/app/(main)/models/chats/page.tsx de786d280dd451550271208b88d74f9a255bb25c3fbe3306f3a1cf10f353eb65
// input: apps/web/app/(main)/models/contact/page.tsx 09fbd2fe7e6f393a03b6cbd1e59210e3400b6a43776b98d65caaf3a7c617c9a3
// input: apps/web/app/(main)/models/eval/page.tsx 254064c828e1a2eba98fa7daa84d77b50f3ccad1ea80e1d26828d3f96bbf1844
// input: apps/web/app/(main)/models/groups/page.tsx fa211f584ee0e23512de960fea037f6fcadb325d2fcfcdc5f4f1d5a2f25c95c8
// input: apps/web/app/(main)/models/keys/page.tsx 917dd0aec742ccc505a9908963d96288f36f88d0712b96fab4d8dc3b2b2460ee
// input: apps/web/app/(main)/models/logs/page.tsx be232f4a17c36e111a6b9f73d5ac63149b17c748c4761c670b36529465e22fdb
// input: apps/web/app/(main)/models/openclaw/page.tsx 8d8d4dcbf3321cb8ae4ecb3565924342285138e438eefa82154e62d63384ab34
// input: apps/web/app/(main)/models/overview/page.tsx bdcb83f7c306fc03e866d1cd639c03b9552a7f432fe18ae051bc898853272dcb
// input: apps/web/app/(main)/models/page.tsx 93b1f5f4d2aac5da5a5e7f5d501da81b14d2a57e6573939c489d2585301a44e2
// input: apps/web/app/(main)/models/prompts/page.tsx 7dc8588ef21dcf25275d812522ec304c45679b2f69b2357b0adbf7b1a34caead
// input: apps/web/app/(main)/models/redeem/page.tsx d339389b318fa627884aba8aaae8492d684ea2a2c955b591855ac8cf801afac0
// input: apps/web/app/(main)/models/referral/page.tsx 6b4c4c772ae59ca2e185d676192f222b9490b86cec930eea8426feb345164d22
// input: apps/web/app/(main)/models/skills/page.tsx 69240fb4085a48ca38a6328b57febf4e978000dfe0cdc4c40eaffbd97fae59d3
// input: apps/web/app/(main)/models/trajectory/page.tsx 835796d26efa956b11a164a3f227067238daa015bbaab9667fb41ff6e4d04e58
// input: apps/web/app/(main)/models/usage/page.tsx 9013da3442dcb8388dc7a998f6df7ddf46a21fff2b21202102e237bd033b0e2e
// input: apps/web/app/(main)/models/users/page.tsx 8f9f36d122d4cbdd6dc4e4873f8414fd793cd4bdca7d7c2cf25d6a5113df3ef6
// input: apps/web/app/(main)/news/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/news/category/[id]/page.tsx 9a4a74a52e0389d02f9c16d560907b2ba26abd2591906028fe504fbad9b58ccd
// input: apps/web/app/(main)/news/page.tsx dd5c43bc1af6af91f52295bdd04f7931b7693ee9275b3c5235959cbbe4b98664
// input: apps/web/app/(main)/newsletter/page.tsx cdba2b84b0d8d5fb0819ab75d90ff7f6483e66c9e333899f77dea5a129224d67
// input: apps/web/app/(main)/notifications/page.tsx 234af97b33a3e9076c7df611e78b9263abd68aeb0d7c1d1559b450cefbaf8c9f
// input: apps/web/app/(main)/oauth/authorize/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/oauth/my-authorized/page.tsx f6d2e5365e74b0d638c02bdc4f6d5e80d0f3d5d52460a60e62eb907842d4a348
// input: apps/web/app/(main)/oauth/platform/page.tsx 4192a9ec1c4c1eefc947d678c9d853c9e0bfa0a541e93cdfe2721a53b0ef88a8
// input: apps/web/app/(main)/onboarding/page.tsx 6359b755d0a0ec3b0a56d4112d04e5628da3ef3b97f39d557a7fa4486ad2cc7f
// input: apps/web/app/(main)/openclaw/page.tsx 2c7b20e43f64209e364976a0a3428e5f9a620d444c1fc2c56022c416fcb2b701
// input: apps/web/app/(main)/orchestration/page.tsx aeea2d2a9e29484b0d6212ee512ca9f171847ad00d74a995e682e4c2af4d7c66
// input: apps/web/app/(main)/orders/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/orders/page.tsx 67eea42886df8f46ffe0453d4a40a9e604b45123a0c1e467c066f929543cb159
// input: apps/web/app/(main)/p/[artifactId]/page.tsx f90a752bb071fcf94e75c2e94caab3bb631c53e925180f76e6b6c318b0bc09fe
// input: apps/web/app/(main)/patrol/page.tsx d69b567b476df9b816539c58007dbde7b0900d528b441fb6bfc77bd8fc3acb05
// input: apps/web/app/(main)/payment/checkout/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/payment/page.tsx 98b710f5372bcf31ec4650968b5e2b1456e1a2d9f6e712b47316894d3e77ee74
// input: apps/web/app/(main)/personas/page.tsx dd03eefdedea12fa2ac12b0a66e860cf6e5f158298371daeddc28ab1f9735407
// input: apps/web/app/(main)/plan/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/plan/new/page.tsx a6a8241ee3392813cdac845e6ec5446a11e2807a32d26251b9aeb5462ddce942
// input: apps/web/app/(main)/plan/page.tsx 52d202d5d16c5ce29667e0c511725cb19f8af451a77bbc9b1e3a617335f67dea
// input: apps/web/app/(main)/play-beta/page.tsx 782878ccc647def051105b9ac08b7fc6a2c19607d43115ab7b792c0df2c9fddf
// input: apps/web/app/(main)/playground/page.tsx 438c3979aa2778ca3d19f79228bca221317ca5c73ac67ffdf53874c05be35768
// input: apps/web/app/(main)/plaza/[id]/page.tsx c915778c9d6147d55911c436bb54269f1ca42cb4d2c9503b6795c7f36d72f283
// input: apps/web/app/(main)/plaza/new/page.tsx fe421778b9c3a46d20cee6b37209cb7161f8e7ce9bfe8f39222a66a640be3da6
// input: apps/web/app/(main)/plaza/page.tsx 4f6f9ad40fbd773fffeb99a5239f9182e79764eb6b1589bca05b414c3ef720f8
// input: apps/web/app/(main)/plugins/page.tsx 1de6ca031daffd2bfde425112f17ef3cc0825a20384eb608b8f6ed0e4e1b56f0
// input: apps/web/app/(main)/points/mall/page.tsx 592ce9daa327fe1cdfa5ec7d8926ecec2ff4ede9318e81691cc701225fde9d00
// input: apps/web/app/(main)/points/page.tsx 604e4d2121bc3f5c20d46e4f7ef5cabeda4b8bf2693798d107978fe280f34960
// input: apps/web/app/(main)/points/sign-in/page.tsx ccfd3923ae4cf3525f47ca64ed3a61b0447a6f5e3a57560dbce9859cedeac439
// input: apps/web/app/(main)/points/tasks/page.tsx 17e726043188e87927a6ff064dc3fd41a414d5143cfeb7951f94754237ddd01a
// input: apps/web/app/(main)/pricing/page.tsx 5e5dea890556bdabeda37bcb60beac95f87c99dd370b9e4cadf1be636f7d6755
// input: apps/web/app/(main)/products/page.tsx c2d683f44fe1bdd7ee3fefc13ffb2fc845fa65d3a6df6c647c478fd6dfbf522e
// input: apps/web/app/(main)/publish/account-pool/page.tsx 1ca83cf308b5ac8e558e4a9cf2a843d8204f76b2c7573b671979ac3f3bfb499d
// input: apps/web/app/(main)/publish/accounts/page.tsx eb73be028c3f2b9f6436b3aaded44c7a67e5a439bc01231fb3919fbec49220d9
// input: apps/web/app/(main)/publish/ai-draft/page.tsx 5b51f98866c099a2e602c5d54d78f25afbf6beeeb86b478d796b749cde333da0
// input: apps/web/app/(main)/publish/analytics/page.tsx feb6ce45b398d2de10587b24e3f3b4ba8022c527ff8430b9c2f31ec6de210223
// input: apps/web/app/(main)/publish/calendar/page.tsx fb8885fc6fbee4208557ab8bb83b6e7a26bef2e513d38519f229302a4ba6aa1a
// input: apps/web/app/(main)/publish/history/page.tsx ed3f4bcb708a68d9860fd45ed97b681125b64aa8ddc416bc6b73e46167d3ebe6
// input: apps/web/app/(main)/publish/monitor/page.tsx a64cb590ce7419039c3df18176807f6dfe8f796b8e4f1b67ccdf70d112016651
// input: apps/web/app/(main)/publish/new/page.tsx c5033cda947bd995dfaaf1fec8c7dcb9e9d613ae9971e24472b5ad8b3b85c9bc
// input: apps/web/app/(main)/publish/page.tsx c8db96a527dec17f81d00d0195ba83a0170b7ef84bc975fb318ec5f98ff384cc
// input: apps/web/app/(main)/publish/workspace/page.tsx 573c363048ed6c3e2e37edf8915d3b3b0615d1b39623962ef2640abeec0b9c57
// input: apps/web/app/(main)/purchase/page.tsx 9b9037ab03cbfdad16c70fbc52f51f7030a69d6b495c8eeb7b35eb5fe0765d5d
// input: apps/web/app/(main)/qoder-reset/page.tsx f09de8c08ab8d1448a9c171aec43138b116ad67b0c572509f0559738ff617ad9
// input: apps/web/app/(main)/ranking/page.tsx 0c3dbe7c4c39c1a653242c038e74c219e766dd1354485e58d4a005ba792aafdb
// input: apps/web/app/(main)/rea-capabilities/page.tsx e34580cab1f3e5fb4cf832d14ae85be6fe0f409c555114077991c1f6f37d4e3e
// input: apps/web/app/(main)/recruitment/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/recruitment/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/refund/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/refund/page.tsx bac3903d15fd9af45f171afb201d8bc3b85eea53fc99a9389474498b10242c81
// input: apps/web/app/(main)/registry/page.tsx e57422d3d18028596004b3782f8e56fb9ff6f45c04a7545685c4e2f0d26612db
// input: apps/web/app/(main)/remote-terminal/page.tsx ee8094697ac3ce3cad15d3eb5341396b30ad5ac71bd7b1018d016894307666c3
// input: apps/web/app/(main)/remote/page.tsx f6204a650ffc1a7ab4784321260a9daf66dfe4bd610c4ad47997d31fc1249e21
// input: apps/web/app/(main)/repo-wiki/page.tsx b776d0293a9ae2641e09cb11c4a99d0bab9e3ac64c4553b6a6c3b12e7c480058
// input: apps/web/app/(main)/resources/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/resources/affiliates/page.tsx 328a1d143d0a5cfb197748ca15940ceac786a31ad6d511f0bac8caf1ba7cfd3e
// input: apps/web/app/(main)/resources/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/resources/page.tsx 2282a3269477fd363ac3f785f8564eea4692d04369c91a41d8a1b4a9b8354b53
// input: apps/web/app/(main)/rules/page.tsx e8e317da7b0d071e47801e93643768ce86ada82117db965915294c3ce60bee41
// input: apps/web/app/(main)/s/[code]/[[...pagePath]]/page.tsx f2faa58dee17e642711bc6a249c8d6e7e8f6b5bd497ed8798a2b6cf71e39c0e7
// input: apps/web/app/(main)/sag2/page.tsx c0cbceb953439ebe9b84888ff9db1c62ee21c407daadc4e72bc57511ec47eff8
// input: apps/web/app/(main)/schedule/page.tsx dae46e58c3f4990fa45236e4b2c4d96c032a54890e95f87ee11d9e43b4f01d3a
// input: apps/web/app/(main)/search/history/page.tsx d3f2486fbd5f6a743dd03a4c5f2a784273c0f89d27a5f0206581d4f9f9158104
// input: apps/web/app/(main)/search/page.tsx f0fa990f776d6ac00a03d068c6fd4a3e8ad522bab9b16bd45bfbabeaaf39767d
// input: apps/web/app/(main)/security-audit/page.tsx acf263013c8b2af76a0c4530999e29f1794c02e4a8613d0b35bf5a5bc7d06ef0
// input: apps/web/app/(main)/self-healing/page.tsx 2d1b424704754aa4fefba1093d4cf8eb748a7652718730498e521c07eda03362
// input: apps/web/app/(main)/self-media/automation/page.tsx 06132aa30ab6bbd8417cb13ba6f5e602b105b8d56606c1c0aea95661ca6d78bc
// input: apps/web/app/(main)/self-media/koubo/page.tsx 742542b5ce387421d03ebdde6ee65f2caea91e6b115ae723007f9738d29424a2
// input: apps/web/app/(main)/self-media/wechat/page.tsx 537f51de7539d81af751c6b120eee8a87146f3289fb3e7c7b4b9891813667eb5
// input: apps/web/app/(main)/services/page.tsx b54ca5c46d6700ea0fd78c5cac5efde5d04098a2be51feba7d745667d6dc7c8b
// input: apps/web/app/(main)/settings/account-deletion/page.tsx c7151d3069d205c6b4814e0bf24b828c142ab878c9ac29f9a61d6e124bd47267
// input: apps/web/app/(main)/settings/activity/page.tsx 4ad9fa43949667b35124fe89123ca12955d3d9ec61cf10f5837187cd0070bbb9
// input: apps/web/app/(main)/settings/agent-security/page.tsx 87599659bb1af0e6dc92254a85602eccfca44bfc9fe33adcbfc5e2a495b6d635
// input: apps/web/app/(main)/settings/api-keys/page.tsx f4e5a0b9635daad50eade48fe02f306f5201a9f91253f4b363a0e1fda237e95f
// input: apps/web/app/(main)/settings/appearance/page.tsx 689a1a172d9d012bbe56f18080cf28fca829104b67a8f896e3314a605d58720c
// input: apps/web/app/(main)/settings/authorizations/page.tsx a8de63e8db559e3bc7c2f54802ce4116e0e28a0a4c7820516e06c9ed011fa481
// input: apps/web/app/(main)/settings/billing/page.tsx 48d0c67dfd2c397f6cd038af66559fd6af373f001c08f64229d795e3b918fc51
// input: apps/web/app/(main)/settings/connected-accounts/page.tsx c66d5be4924bbd27a2658f45a82cc5d5de73e642830f13769e4d74337d0a6435
// input: apps/web/app/(main)/settings/dashboard/page.tsx a2b3e6e2c7996831c464d7a19943283f43d1f7a577b176cd5404ff0b340b9fa7
// input: apps/web/app/(main)/settings/data-export/page.tsx 9881fc24d5b223bb1c617cc5474207576a192ca7a31f77e2f6f9411ad615dadc
// input: apps/web/app/(main)/settings/data-rights/page.tsx 4527538257a5f562d47e32f7834f9aef0eec226e76b50450d76661b3bc23ec0e
// input: apps/web/app/(main)/settings/devices/page.tsx 228886903111f6dce747ca44b442d4e381b0813656c0459f3d00e0767b2fec74
// input: apps/web/app/(main)/settings/gateway/page.tsx 4eef35b03c2dbdef89ee8baff5d817d53877f8ba5b13218e177ea03a6fd1049e
// input: apps/web/app/(main)/settings/icp-record/page.tsx 6524629dc5a9d07d534922c7c447a7ad8e5f18f3fcb2540fe5a81bc69c287d4e
// input: apps/web/app/(main)/settings/import/page.tsx f383c4ae391d46423f5dba70543cae089dc143a84453f557522cfab304307d54
// input: apps/web/app/(main)/settings/llm/page.tsx 44e65d6154b30768301dc12175cdd7fd51825dba2744fc4a8035c7ad723db1f9
// input: apps/web/app/(main)/settings/login-security/page.tsx f28a4fd8caef0ab15d47b02fecd5710c4dcc04606cee3300ed6631a7b0a9f1d6
// input: apps/web/app/(main)/settings/model-record/page.tsx 3b22aff08cb640bc071cc56645841d003d647d3a8a029956437557631007c23d
// input: apps/web/app/(main)/settings/notifications/page.tsx d1e4eea2298fc5afede8ee3cf605437f881affb2e97af4d48e6a479b0461de22
// input: apps/web/app/(main)/settings/page.tsx 7284c58464e3367bd25a4afdf2ecc33d3f8609e3ddd26db461c94fc44e310884
// input: apps/web/app/(main)/settings/preferences/page.tsx bfe611f2d7cfd668a3c382bbc059e075fca731e2a09bb2d8619cd3492a125ac1
// input: apps/web/app/(main)/settings/privacy/page.tsx 694d2c84d38a479419c64453dde3149c59b31766b0c712f8ed357c021f0e7e5a
// input: apps/web/app/(main)/settings/security-log/page.tsx 8c41b8c47a2d116a049818b9aad1dc7d7726601e9ad9f8a240af03aa4ceedbe7
// input: apps/web/app/(main)/settings/tenant-apps/page.tsx 59681d015f6c45fddd8cf63d55e7c149669afc3bbc0673874cea4ef48c88fca2
// input: apps/web/app/(main)/settings/usage/page.tsx 07ef54b204561a9c6cda33f325410b673cbf1e4e860c54f13da41b576eaf52d5
// input: apps/web/app/(main)/share/[code]/page.tsx 167c448e4b4a8fc29be5687451d9507f01ee71ce9633cc34fae01875dea45992
// input: apps/web/app/(main)/share/page.tsx d5df784435de4fdc6af70d10d3c1dedeaa4359289d56e9d4da7778f0acddb552
// input: apps/web/app/(main)/skills-market/[id]/page.tsx 22c9297245a249350e204aacc1e1e978198704afda124abd0e11d6e06c91f8f9
// input: apps/web/app/(main)/skills-market/earnings/page.tsx a3b4708e18b6481bb4b848685d8ddb9b2095a15d4a32c48137522ab7452f2d4c
// input: apps/web/app/(main)/skills-market/page.tsx 141187001cb72361a16881334e39beca3d32e0fea9f97b662200ac9d3e60666a
// input: apps/web/app/(main)/skills-market/purchases/page.tsx 9f4c4a2a74e03604dafc2f37e55fb01d10982c7d3c1ebb03d3ce27447f8cf552
// input: apps/web/app/(main)/skills/market/page.tsx 2c63da691caa7068a579de9185080de108a8e760c5c134a9d59e79996c31c1a5
// input: apps/web/app/(main)/skills/page.tsx 38765932b5d79e111a9d91fa22317363d4be64742dd17ae1e1d012e9cd098f40
// input: apps/web/app/(main)/spec/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/spec/generate/page.tsx 0b66704dd84b95396b47d1230e06a38ae5e4e8d932cc30829e0182d7e20f829c
// input: apps/web/app/(main)/spec/page.tsx eba36a60dd74e8e384066c3b91d6452684f35f186c3379da604e80bcd0cfcea7
// input: apps/web/app/(main)/spec/templates/page.tsx 4bc405611803d32d63d6d456f3ee1360cf064802d155af1a8af0b2d31c583e79
// input: apps/web/app/(main)/sponsor/page.tsx 68880f94f6ba6021dd6f4353d3fd40a8b20ed6a6fa2dd24738f63b42aa01a3cd
// input: apps/web/app/(main)/start/page.tsx 87d0ab1e9758b4a49012a15648ae7f1c58ef7e665fa44469cb21e8c7ebe83a29
// input: apps/web/app/(main)/stock/page.tsx 482a9df6c9f2f8bcc0d37ce7c217ef97c59069a1ba48fcef97d156087baf87d8
// input: apps/web/app/(main)/student/certificates/page.tsx bb20d438622507da3b634c005639280a69a5f8ef6b8d98338d742af0c071b153
// input: apps/web/app/(main)/student/my-articles/page.tsx c4dcb7e7c9232d7ef772b12b95bffb0ca665fefe2c8e9cb599f53ce3f3166665
// input: apps/web/app/(main)/student/my-asks/page.tsx cea039dbf78a9f1a68437a85b52950dece521f208802c1a3b4f8481fb5d43970
// input: apps/web/app/(main)/student/my-circles/page.tsx a77a6e5160e3a28f8303a46dc0d4689aa7123287c3461b2a29b05709b240bcd3
// input: apps/web/app/(main)/student/my-comments/page.tsx 91f4de4a9ee680af7fb1654a6807f9cdfb5ff5449809900b8c5e515b729ddb4e
// input: apps/web/app/(main)/student/my-lessons/page.tsx 1971e269cce5a57a7b74c2355c34fbe838a43e893f3430a3664685a0504e53f3
// input: apps/web/app/(main)/student/my-resources/page.tsx bf231e2390f94da00ee59649ed53da2196eb49f5950daa5b70e32dd4a58c9573
// input: apps/web/app/(main)/student/notes/page.tsx e7b3610c39503475e1913ab6c3b97015443cfcb95db5c694303d7a9b12830989
// input: apps/web/app/(main)/student/offline-records/page.tsx 39c1859bf7f03b1701ac6f3a6307f57dfe383f513fecaddc75e8c4c939a4ca39
// input: apps/web/app/(main)/student/page.tsx ac93915bdc9e4fe388a478b5adf44747d325832d539bc5b6ca85cac36dd3ee1b
// input: apps/web/app/(main)/student/papers/page.tsx d33f754ed87b73538a2b4582772aa191f9ad901d3d3cfd2015a5f61ec94bcf82
// input: apps/web/app/(main)/student/wrong-book/page.tsx 90100b9a4b070acf7b1b221dee6446efb6d9ea5f6e5ebf13701d995b2c06e1c3
// input: apps/web/app/(main)/subagents/detail/page.tsx 9359d13849f61b635b20f6404c709efda2753d05a97abd156f4e72011117ff77
// input: apps/web/app/(main)/subagents/dispatch/page.tsx b7cce11f60cfe4a2efe4c20f9334a3a5011195bece253446a7c17f1689f609e7
// input: apps/web/app/(main)/subagents/page.tsx 077923b294758bbf0276a5d067ad944e58f356c1d88cef3acc4a4a6bc72d4325
// input: apps/web/app/(main)/subagents/topology/page.tsx e107d27263a80c1c634fc3893d3da3aafe75d61975666a5e08b5c2bc50b05747
// input: apps/web/app/(main)/subscriptions/page.tsx 3f9025e33cc27dae85d9ab934f480dcd3aae89efe70352f6eca71e9124d20150
// input: apps/web/app/(main)/super-agent/page.tsx 588aa382f3863c529006800a4ef8743bf65c589674f555b54583173ba5f0d8e1
// input: apps/web/app/(main)/support/page.tsx 277f8ca69451aa38b2a12236c8c5d5fd2fda267ff50576fb1db311d2713f7060
// input: apps/web/app/(main)/tags/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/tags/page.tsx 3bde9a4c74f9d2d5b7c47b12c663ace857f439ffcce3b9936f45fb9161548fc8
// input: apps/web/app/(main)/task-receiver/page.tsx d2f7ec24e0bcc2e4290862e6e996b4e4ea9c9a632e5cc9839b542a31089f718f
// input: apps/web/app/(main)/team-knowledge/page.tsx 4803178f5f5b7088709f655dfa92189fe99589aa987ca4371bf856eb3f86f4f2
// input: apps/web/app/(main)/team-memory/page.tsx a3a6955b033324ed4102d3161c21e3ddae020de4c406de9ce3e1aebfe52d30ac
// input: apps/web/app/(main)/teams/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/teams/page.tsx 0d3525961763058a8b88f104f616b87640eabee8236deb1452b5679d2ca77995
// input: apps/web/app/(main)/token-value/page.tsx 7db051b0d970d36bff40b07cf697b04c470f5f6f916eb51650a3a03036eeffc2
// input: apps/web/app/(main)/tools/exchange-rates/page.tsx 2e26e50ba728db4becbc7c1af2f32139eee81edfbc84f5186adc9b971c9e2686
// input: apps/web/app/(main)/tools/page.tsx acc3137a239a2fe5b00b51b85b4b4ca255ee9c6a16de90b6c598a9c69003fec3
// input: apps/web/app/(main)/tools/pdf/convert/page.tsx 054b1743f0143185813f1a0603b31fc22fbdad8d0c626ed700e44d6b69ee5e9b
// input: apps/web/app/(main)/tools/pdf/merge/page.tsx 2be21487932791a00708df4c903cdd6e2193a81d061972f9a690740f8b09cbea
// input: apps/web/app/(main)/tools/pdf/page.tsx c0e4cd3a4fe59b70fb204b3b62f4a2cbd5d7f7b57ba8bbc4eaf07d13d628abcf
// input: apps/web/app/(main)/tools/pdf/split/page.tsx 1e67e2564dadccbb8d2b0585195df2aa6742e32b5800b3ff1e7f635e78a5efd1
// input: apps/web/app/(main)/tools/pdf/watermark/page.tsx ee9afbb44b2c8cba1bbbc1caaf3fbe154f07b75e4cbc6d6f7c04497fe178d43f
// input: apps/web/app/(main)/tools/voice-stt/page.tsx 1a82932ced772f373af3637141475ddf58416a3383f63a928e0ad554a7701ed1
// input: apps/web/app/(main)/topics/page.tsx a90d990570fb92a2dffab95c473396e60c0115122b3223f63a419757e5a78f37
// input: apps/web/app/(main)/traders/page.tsx 66737459158f04ae8889089d0f4076227c845f5bb88c0a8634821ddca14c0c23
// input: apps/web/app/(main)/use-cases/ai-design/page.tsx db3a2a7b9ba4bef40cc4aae17ac353aa008801300cc8bce2c9506ae6993aa074
// input: apps/web/app/(main)/use-cases/ai-edu/page.tsx 1b3476aba37cc8f1a7bc9ea336315cf2209fe35d332fb4f61bbe15a53893c393
// input: apps/web/app/(main)/use-cases/ai-marketing/page.tsx 9bd5de87e09bab742caf0be0a05346fbbe88c0209bab0278d41ac4b1a1ad2d7d
// input: apps/web/app/(main)/use-cases/ai-research/page.tsx ad0013725d6c08ecabe7cbbfd2c14b2aecc309745e4f88517ec4cb47f1bd024a
// input: apps/web/app/(main)/use-cases/ai-translation/page.tsx 7fb4657bdc56a20960abfa1d6090b1780ed7fdcd94c21e29d31f5240627a88af
// input: apps/web/app/(main)/use-cases/code-assistant/page.tsx 82834d61525c2ea679c45b59ad43a3ba5fda0caf0b4c6257211a3738dcbf6f78
// input: apps/web/app/(main)/use-cases/content-generation/page.tsx ef17678ce1e00f8917a9527f0a2fdf61ef18d2cf9fb194c1c6684c91ec327242
// input: apps/web/app/(main)/use-cases/customer-support/page.tsx 51c63f50ce4e85e4ddd7970fcc733e90e6e386f57e6da63a4308a19013219036
// input: apps/web/app/(main)/use-cases/data-analysis/page.tsx 68b231e40ebbb82aa410e3d58dcd4b0e1d700169748e406536be7050c8046ce6
// input: apps/web/app/(main)/use-cases/hr-recruiting/page.tsx 92c1e701b0ffe31b33abfed8cccc8211ed77ace9fbb78a9782aa61ccc330a571
// input: apps/web/app/(main)/use-cases/it-ops/page.tsx 546a6fa11fbc860b6c99cbcb489e6ed18a661fcafe5574f928fa7064969d190e
// input: apps/web/app/(main)/use-cases/knowledge-base/page.tsx a3c2d27f0519b37331c0f0604281f085547c71e42d4e94f1e63dd7c073543707
// input: apps/web/app/(main)/use-cases/market-analysis/page.tsx d4d87f25827ac34c2acde7ec896b323f2f2700556ccc4e3029eaa06c607a1cdf
// input: apps/web/app/(main)/use-cases/page.tsx 54b86399517b9a72601b571c0d727d1737d8ece9488b4db532954b86a061145b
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
// input: apps/web/app/(main)/user/realname/page.tsx 4b43c09199a0f3aacc5c2651a73827648dcbccd31028aa12fe052aa7b02ea02a
// input: apps/web/app/(main)/user/resource/page.tsx 2fe58cd0241be1aad53bbb3a48b65753be249ef5335220b79749504b32f5248b
// input: apps/web/app/(main)/user/security/page.tsx 4918a9e989591f6575e71b4e2f5b7703c59d4c4b88ef03a50c467b1a7ab811b3
// input: apps/web/app/(main)/user/sign-up/page.tsx 524d9239b1c452e1dc955a549959c16b584b8d27e9b5da6390d32040c5663bd9
// input: apps/web/app/(main)/user/subscription/page.tsx 65a7ec8824f7ceb36a5f17f893c40e1ee145261569f7a2934414fed9d03a2368
// input: apps/web/app/(main)/vip/credits/page.tsx aa32bbca2fa70cb41435ad388e017dde267d75ecf4a1ed236a61bae19825d89b
// input: apps/web/app/(main)/vip/details/page.tsx 47d356812c1b9b7e655f24a4667a804575da06cf6b5a1c60153cf5f3a037c6e0
// input: apps/web/app/(main)/vip/enterprise/page.tsx c53caa4df1b224851fd752a15659f34f87d256151116ee23bdd3069e493f9760
// input: apps/web/app/(main)/vip/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/vip/referral/page.tsx 323898cb0c8a71c29031746be1bfdfd57d5fb13a85b497631642cacd889ef42c
// input: apps/web/app/(main)/vip/refund/page.tsx f396b488ce67a2aea683bb291a8582470f31449e3c4ca803fcd1aa1206d47b11
// input: apps/web/app/(main)/vip/trader/page.tsx ea2b29b90e26315b4908a21fafe672d9d1838a61fdbded47fe334b606054d3fa
// input: apps/web/app/(main)/voices/page.tsx 88ea11c9696ea64e87a3e60a1c72ff614095cd5f1c3a58a2883275e47f57e889
// input: apps/web/app/(main)/wallet/bank-cards/page.tsx 2d55243adec5423b4b08e5b6a7315f24d4c9978591624231cdab3f9b8e98c824
// input: apps/web/app/(main)/wallet/page.tsx 5ddb7cf10f7b36957f9d294c9d094e3b16b0f97c1959b36303f827e3019bd8e7
// input: apps/web/app/(main)/wallet/recharge/fail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/wallet/recharge/page.tsx 3ad51c60f536516e42ef53f549529771c6289101b9ec5fe4202809c0c4d14528
// input: apps/web/app/(main)/wallet/recharge/success/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/wallet/withdraw/page.tsx d5044e6c319450c92df499e2149abc38969a70bd8abf550a76c789f352599d2c
// input: apps/web/app/(main)/wallet/withdraw/records/page.tsx 1789e0bfcca99d808ceba59b60cdc6dd480f56d23cde0237f8f51e6389d059c6
// input: apps/web/app/(main)/web-tools/page.tsx 1a34ef5c9830649f63e40610482b282b63fc932bdc32cba9cce6f0993f5cfbbc
// input: apps/web/app/(main)/workbuddy-reset/page.tsx e8f6797d00dab9b1c71316e7fdc7d1ab2ea7681389e824bdf61f59a7582aff37
// input: apps/web/app/(main)/workflows/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workflows/instances/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workflows/page.tsx a9a2125cd9f588ddfe7994d3714e9d72563d3fe4d5d06de5cad8674546f3f549
// input: apps/web/app/(main)/workspace/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workspace/page.tsx e109f8066e60b882541d7ea6a5b619c3a02c8cdb0de8e2cae7d59ad9463f1a68
// input: apps/web/app/(main)/workspace/permissions/page.tsx f4d8baa68db83f0cdd2c97d10306a186b80985ec40b7022c8c285ce049a16e26
// input: apps/web/app/(main)/zh-TW/use-cases/ai-design/page.tsx b9f6145e08ffb2508ec59326f51178841aedd25444337fb929fed511d5b24cc4
// input: apps/web/app/(main)/zh-TW/use-cases/ai-edu/page.tsx 84c0b6ea6ca8257fe5644d53fdcd630fa39b11413dfa9236a3ed0cd64368972b
// input: apps/web/app/(main)/zh-TW/use-cases/ai-marketing/page.tsx 10b871136782a1006b5e77963692fac719576b35d7b39723a50bef16501e8c3b
// input: apps/web/app/(main)/zh-TW/use-cases/ai-research/page.tsx 0d4ad81477e9279799647d77beaa86e672de86500b7cc1ee5f7442f92dd50cc1
// input: apps/web/app/(main)/zh-TW/use-cases/ai-translation/page.tsx 24c4d7ebd95ca0ce175013fff7538a1aa4cc0ea810574b571d4f36cb0d771243
// input: apps/web/app/(marketing)/page.tsx 439650cb0c011d0baed59f6c824cd47221eaffaf686f22fb79118eefd1b4d9df
// input: apps/web/app/(pilot)/shared-pilot/page.tsx d12527b289bf881cb2b8d986637cb945da1be34afa07427b7455e17737ae922b
// input: apps/web/app/browser-pip/page.tsx a698e3124224fcc0ef69cadd6004e91a50090b2ba44a55ed2db654a74810526a
// input: apps/web/app/e2e-harness/markdown-stream/page.tsx da979112451fb93b65b21a631fb27e6c3fcfeb2d8f9a89f7f69d12a52cd98f13
// input: apps/web/app/en/agents/page.tsx 64f487b7f53ff1bc688debb4bd68a0a98942927f52531ea9018eef182045645f
// input: apps/web/app/en/docs/page.tsx d334c8a7b144cccc4ae9b47772d196e695919399904a288d302e37c0a0c99ad6
// input: apps/web/app/en/models/page.tsx 61a6e4c6f46892c3dc777f45228dec44ae804366173900b111469ce5a35c742c
// input: apps/web/app/en/page.tsx 0046ce2dd615803bb0dc6c6801f538b57c17a0f521f10c7015de5e0b57d2ccfb
// input: apps/web/app/en/pricing/page.tsx 842d933bd93f67d7f9eb7af96da8c5614d1e01ad898da80b22202b50933a88ca
// input: apps/web/app/forbidden/page.tsx 7e66da391b84e4d0d9f04663f7080dd7ac926b44bd5823780a5e3bd88d9d990f
// input: apps/web/app/gen-ui-audit-verify/page.tsx 23578c6aae8c3e37d2d647684a37dffa129e7275846fd5424ea050ff8e43e8b2
// input: apps/web/app/h5/share/[code]/page.tsx 167c448e4b4a8fc29be5687451d9507f01ee71ce9633cc34fae01875dea45992
// input: apps/web/app/login/page.tsx 3f64d0db525b883d412f8b20361a03067da26adac4823aeec328fd0ff74e89b5
// input: apps/web/app/m/master/page.tsx c20be140370ca9afd3489d1b10ef6f15b20b043fe2573c4dfc60ed8670cc8b2a
// input: apps/web/app/sso/[provider]/page.tsx 2e3ad3fd3b98fe0c389e046ea3c1b618760b6658549e85b3cd7af3d8cfb0c8d0
// input: apps/web/app/sso/auth/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/sso/dingtalk/page.tsx 100a9961b21d9382c754b764cccbd26b0ad737c75cae1eaea5ff0182936f392e
// input: apps/web/app/sso/login/page.tsx 21481e01d3da5a4832d7862a1e6fef62bcedd41cfdee76c0da05580892053077
// input: apps/web/app/sso/mobile-auth/page.tsx f6c51a1ea23764b025e27b0dcd5af679feb42a42404a08dd4b0c905e2b2dcfc0
// input: apps/web/app/sso/redirect/page.tsx bdf4f937090bbd2036ff68e338493a2c33db74535aea56f609dede6afd68cec5
// input: apps/web/app/sso/register/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/sso/wecom/page.tsx 2469690dbcf943c25c8fea4dd48de9fc4d92d7e3b3b2dca6c80da7d3a91980f5
// input: apps/web/app/status/page.tsx 52242dcd0258d9dad1f0de24e1d9595e677316a07020ed3885d4c56eec241175
// skipped: excludedTopSegments(sso|h5|api)=9 pages; duplicatePaths(保留先扫描到的)=0
// generatedAt: 2026-12-13T10:37:42.706Z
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

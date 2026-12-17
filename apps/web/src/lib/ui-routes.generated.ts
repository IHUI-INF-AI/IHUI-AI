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
// sourceCommit: 6ee07cc66983770136a242accfad1294aa271735
// inputsSha256: ef20ea49ae96443c9f4b78764cb53f4d2d6a03df0dc8d9ffaf5f1107f94d88fc
// input: apps/web/app/(auth)/apple/callback/page.tsx 89fcde351942f1e6cd19e976c3fec39222e80a77396a1d413d16f450d9f95cd8
// input: apps/web/app/(auth)/callback/page.tsx 5c520fe4b95ed2f55bc6ec9b171f5cdd1deab6834238931021082337e3fc26dd
// input: apps/web/app/(auth)/forgot-password/page.tsx ebf3e4b50c09d9871131b9fbdc5cddb79c0f9c73bc5775c5ce56dd08a0fa2443
// input: apps/web/app/(auth)/google/callback/page.tsx 778afef2ebe7dc574ecbccd2167821beeceafc85382cc082b3f6786d2c6b75be
// input: apps/web/app/(float)/company-float/page.tsx 1515b9021bc311a061e16918b71166f58fb35c5a26f96ee554f4c64e5f095adc
// input: apps/web/app/(float)/master-float/page.tsx db75ed5d8a949fb42faac4bbed14c257ed30bcac8ff5216a858a34b22af45872
// input: apps/web/app/(main)/a2a/page.tsx 103af3962c6c4979b66b8c09ec9b70d37e35a9c381cd6688ed4f6b92a0ffeb7b
// input: apps/web/app/(main)/about/page.tsx e4da87e33fd75de0c793af97c5b89a73f0ccae6d409ad55be622611b367317be
// input: apps/web/app/(main)/account-pool/page.tsx 80bda40b8f63d046688e894157f193e345ae1a6d64e98ffc6579b78ce590037f
// input: apps/web/app/(main)/activities/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/activities/page.tsx 121349a46fd192f6d9eff9a80fa86247e9e6978e6b666d12abb228e3db1b47a3
// input: apps/web/app/(main)/admin/about-us/page.tsx e2a19d77991d8f0b5b6ec872e8ee93caae7183d748c0d2aa9e9401d0471834b3
// input: apps/web/app/(main)/admin/advertise/page.tsx 9441858655e56f815c979141a0c7580cb3e156bb5e4144cac58850d732cb3004
// input: apps/web/app/(main)/admin/agent-rules/page.tsx 9f0f97c1c691d0cc40b48136e350fc4360bf42fe143308fc8522fc914a61d0d3
// input: apps/web/app/(main)/admin/agent-task/page.tsx 7430a3c7f6f7b2a983963fc81c09bf4ed525c52b31d4f24e1e60d0e378512053
// input: apps/web/app/(main)/admin/agents/categories/page.tsx f8cae2f295dae565b10a27fc2f4f2f31f07dd9e9f023414467340b14a1b1fea4
// input: apps/web/app/(main)/admin/agents/examine/page.tsx c3a580bf3226907dfd43c764aaff55797d93a2fd8bb1b9d3d084d0df6f78bd8e
// input: apps/web/app/(main)/admin/agents/page.tsx 5f7c24d2831de50015f5d0b427b50d66ec591fb848cc498bf6d68a2689b17959
// input: apps/web/app/(main)/admin/agents/settlement/page.tsx 6a59ae844def6a4d852a16266cb68c32823f8c8ce945c72eabf42cd5f978ffb2
// input: apps/web/app/(main)/admin/agreements/page.tsx 6f2b33fa7f02d6378fa085ca6fc9c5745184b1caa184c0a5b404fdb5c2e01696
// input: apps/web/app/(main)/admin/ai-cost/page.tsx 8683780e5acd8a604f9d1de099450ced0fc7f4a3f51d3a342efa2d65ce2af651
// input: apps/web/app/(main)/admin/ai-feed/page.tsx 7746ed2bb86d0c7a080a198cf1620b79ad15766c103392d74b4b8406c5df0fc7
// input: apps/web/app/(main)/admin/ai-gc/page.tsx 0c6aa339e14ac66db0744dc797e83bbbd0f7b31f024e33cd22f2daa8d59ef0e8
// input: apps/web/app/(main)/admin/ai-metrics/page.tsx a571b6cc73a0a10c59f83df9056e991ee2ba5b8e10ff40d323382a47c310a41a
// input: apps/web/app/(main)/admin/ai-models/page.tsx e267cdb737382f7e446da5f4679889cd6f58ca9de71d4610719dcf6689b16a63
// input: apps/web/app/(main)/admin/ai-pricing/page.tsx cbfc2711de1c26b1c1346784f9319bd2b1681df1a25dc20cac88c981a40296c0
// input: apps/web/app/(main)/admin/ai-skills/page.tsx f7ecefd78d6ced58516553afe7995db1a76223756e45934c7162dae96ce8a79c
// input: apps/web/app/(main)/admin/ai-world/sites/page.tsx a59630014a676a9eeb4da9adfd7eb67669c41cb565a8f8c0f13d88aa093ef925
// input: apps/web/app/(main)/admin/announcements/page.tsx 32dab6ec13d951b763e3b41fddfb10b1c37ba32e3fe498482c3cd61b1448470f
// input: apps/web/app/(main)/admin/api-debug/page.tsx 7e51b82736bc3370cbef185ffdb85b73ad55fa2306c1bd6c9b754ac920bb4a23
// input: apps/web/app/(main)/admin/api-groups/page.tsx dba422f5c53d7754b75295c93a18df8b09903525fb88cac27c930910dc3d5481
// input: apps/web/app/(main)/admin/api-logs/page.tsx 5d1401a8c5a35233f396965956c8f4f7227ea67dfd1d331107ed2a83dbc255af
// input: apps/web/app/(main)/admin/api-platform/apps/page.tsx 9f73c43dedc59b957081224eb2487176e9cf91f7bd7e1dd1348a504744895f6b
// input: apps/web/app/(main)/admin/api-platform/billing/page.tsx 153f2c84cd991309c82a383399bcf9ee777c5edb656836f727294da2b849335c
// input: apps/web/app/(main)/admin/api-platform/packages/page.tsx 9044d6e0c04777622fd0d7210cfdf263d465dd3eb709e8304291ccf2d1079bec
// input: apps/web/app/(main)/admin/api-platform/usage/page.tsx 2159039cf370ba191522c537d17de674b3976d42759fc96138e8d8d5d6c8c357
// input: apps/web/app/(main)/admin/api-usage/page.tsx d5c612e8e0e9ef23f705684540ac286eb3def164eaa871c8bd751f10d6e545a3
// input: apps/web/app/(main)/admin/articles/page.tsx e1493aba1f2bc841eea5d3b355ae69dcf41b8a00ba000091670e1100f7468842
// input: apps/web/app/(main)/admin/asks/page.tsx bae1d337034000a2b3ec46064e3c7c2378f7e32f304965a1b357f926e4ae691f
// input: apps/web/app/(main)/admin/auth-accounts/page.tsx 0d886106ab1f626e2811852424aaaeda7605e4f0c2373573f550dbdd4e2c1da7
// input: apps/web/app/(main)/admin/auth-dept/page.tsx c9048ded53514cec2b0424c48f9cef77ef7ada1c768d7de643879d0008ae45ef
// input: apps/web/app/(main)/admin/auth-find-info/page.tsx 037cc22d33d524caa36e59a2526cea1cefbf86cc9d70887a953aac72a86294d6
// input: apps/web/app/(main)/admin/auth-role/page.tsx 55a0226fc98316355db9fc2b482aa8d70a1649527c3dc71fa2d629159bb84013
// input: apps/web/app/(main)/admin/auth-user-vip/page.tsx f79058c9836f96843becb96fcbeb994e10439fc0046048e749c56c43c551a6e1
// input: apps/web/app/(main)/admin/auth-veri-codes/page.tsx e2da4a36469f81eb6ad949cc9f0cf980f61ab6e60bd31a13ff39298a3d69381d
// input: apps/web/app/(main)/admin/backend-health/page.tsx 2943c83c5669aa1c5d7f654d5c27d1cc2f556c2810b7bb58b1721abf2f4462d4
// input: apps/web/app/(main)/admin/backup-jobs/page.tsx f6293cb0477e65bfc8a53b3c8c4f56048221f8647f19e5396419d82cab150fac
// input: apps/web/app/(main)/admin/behavior-analytics/page.tsx 94a0f086ba6ced73140eb7edc797ce1898a03bdf1d6827da8a7d64a2a0c0db7a
// input: apps/web/app/(main)/admin/behavior/page.tsx 5c089e646f66a1e19d45dd0c35089e4e3244ae5e9c131b2b135be34df7b0472b
// input: apps/web/app/(main)/admin/bi-dashboard/page.tsx 7614498e611a03648ae9baad53752629575358456c0077639dae64f7fcd8a4d8
// input: apps/web/app/(main)/admin/carousel/page.tsx 6bd992ff8533550a2ea76306b06b68441949bde164b87b74e254a6b71546c9a0
// input: apps/web/app/(main)/admin/channel-quota/page.tsx 24a3032400da181652e0e4dcf9b09a31760ab809d89efc2a5459e95d7b2a269b
// input: apps/web/app/(main)/admin/circles/dynamics/page.tsx f69ee4f3c0dc1e760602e6376d61d838bf1c202db1047d88ff15c68819a8bf41
// input: apps/web/app/(main)/admin/circles/page.tsx c9e49d6abbb66fddfc2ae98060221497d171cc4be6adc7c9a9b649af92186ba0
// input: apps/web/app/(main)/admin/comment-logs/page.tsx 41681340d2b5d51fa229e08cc344fde68885f95ec7c0f6ea915b6e2516aa7383
// input: apps/web/app/(main)/admin/comments/page.tsx c6a3cf31626067906bf2c80f2628314d2d17140adbb755310a56251c9a472c9d
// input: apps/web/app/(main)/admin/configs/page.tsx c7d25e9dc2446070a3d8fddfd6d39002df7d4dc741743c38100a5846babcd7d3
// input: apps/web/app/(main)/admin/contact/page.tsx f7f6f7ac07c06e07614432aa1ebf6d4c1bca1cc755c36a1e11d194734553b998
// input: apps/web/app/(main)/admin/crew/[id]/page.tsx 4f59dac8a3a1c8070195e179f88ee57dc1024c88d59d0fec3e7107d0b4d0dd36
// input: apps/web/app/(main)/admin/crew/page.tsx 5dcc107cc68c64277e8222db066b0ced4061c21aa25c8f504c8f6ca6e54a76e7
// input: apps/web/app/(main)/admin/customer-service/page.tsx d00131f5493c4317553ad30435f55a372e745833327497a7d1b51507dd83bd06
// input: apps/web/app/(main)/admin/database-optimization/page.tsx c8bde008eea7a97f93228e1d1b54e055f69f39e63e0c3600513b803e64219a41
// input: apps/web/app/(main)/admin/demand-audit/[id]/page.tsx 4f59dac8a3a1c8070195e179f88ee57dc1024c88d59d0fec3e7107d0b4d0dd36
// input: apps/web/app/(main)/admin/demand-audit/page.tsx 76b43f169972a9b4ec4c7bf3554158b3f49093de959a8304fc870e51cfb481b7
// input: apps/web/app/(main)/admin/demand-square/[id]/page.tsx ade95bf1226705ef57f39c988c1ee165c8cee074436ea543a8d10903044a5514
// input: apps/web/app/(main)/admin/demand-square/page.tsx b8ed1c369a763b0a037abfb2f3580ee327f81b4a110ca9968a297ea278a4a264
// input: apps/web/app/(main)/admin/deploy-diagnosis/page.tsx 94ad5acfceb4d9cf1d9d6feb488ab94fcf29767bd7949ebe5f1e90fd11f401fb
// input: apps/web/app/(main)/admin/developer-link/page.tsx d36ad8ce204b5e3ea74735da786b500b1d158a1fb0e397a743244cdef8b04ab2
// input: apps/web/app/(main)/admin/developer/page.tsx 4816fbd9df306dfba921c6163473a413f470039f0207bb4eb2b9e5f59457ce49
// input: apps/web/app/(main)/admin/dict/page.tsx 9ed4e4f9c2d14e402c1f682d71e03e81f0faa8aa30139c9bb14c4985a0a68408
// input: apps/web/app/(main)/admin/distribution/orders/page.tsx d0795e27036f7bf0b39e0144ccf1a08af60f25b2998e358ee2bec19104964085
// input: apps/web/app/(main)/admin/distribution/page.tsx d2e9f29c91e50f90f8e6fcfc375b1f82f084b2d9956050bec392d32a9849ea25
// input: apps/web/app/(main)/admin/distribution/rules/page.tsx 65e3e4d262c821bc6fc4ffee7fa8793c25c4b2e25d79f674ac78cc0ad99eb46f
// input: apps/web/app/(main)/admin/distribution/settlements/page.tsx bc1bed84e4589fe3740d08b7835bf39b692477b40abf2334af135c8421e24451
// input: apps/web/app/(main)/admin/distribution/withdrawals/page.tsx ded3dd0079b5ca020ee71492cf4f1c2747ee66f9e7b2439f42d3bd6f6c7e2a76
// input: apps/web/app/(main)/admin/docs/page.tsx 1784ff16942b18f2fdaef3709eeab0e804ca2e0a28dc6f24495f981dd10d5eeb
// input: apps/web/app/(main)/admin/downloads/page.tsx 1d95fae27fb0f8203b87b085914c21434b158acbeaa354b798914c02dc5f02b0
// input: apps/web/app/(main)/admin/edu-settings/page.tsx 9c47a96a9d4ef190ad010c66c58b47ee7f4539dea2030474704dffac8c9f4dd9
// input: apps/web/app/(main)/admin/edu/answer/card/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/answer/online/page.tsx 4a27c873d1706865e9e969a8b390f544e67104faff693e3ed745d3934e4b22da
// input: apps/web/app/(main)/admin/edu/answer/programming/page.tsx 1eebc2041a95e1766a9281f1e573fb9586cd437f041f85d4d28f9d2dddd0ca5c
// input: apps/web/app/(main)/admin/edu/certificate/issued/page.tsx a715e1ccd0d9d44672400874ba8ce604014e0e2f0ac203028998107a0f731306
// input: apps/web/app/(main)/admin/edu/certificate/page.tsx 47ae48377c2c48fdbd8b570071891437a1f4f42b68834c6669a9325416b02f7f
// input: apps/web/app/(main)/admin/edu/certificate/templates/page.tsx 62e00983ad69e6e5cb06fd685cbf5701302377dfbf835ba672b2153b2464cf32
// input: apps/web/app/(main)/admin/edu/class/members/page.tsx 4f51bae7cb03cde6abf23b4810bd9097d5058e3dcefb7fc5e91f0fad17c3b4e5
// input: apps/web/app/(main)/admin/edu/class/page.tsx a167bc090d901ef772d363ae05da642515ceebd3228ba7649ab2e74ce0e55fc9
// input: apps/web/app/(main)/admin/edu/class/schedule/page.tsx 18579238070d8c5d97f4266dab8747480066dd842d217dd9772aafb114c78c47
// input: apps/web/app/(main)/admin/edu/course/audit/page.tsx 72dc79343645b60cb48b61046dd0ac25319fbf340eb66d36d5c21da5bfc081ef
// input: apps/web/app/(main)/admin/edu/course/categories/page.tsx 92c6f2df26a97ddb205863ebdb8334b94bc96b7a26f2851b2f1e3d2a7a9e8ce1
// input: apps/web/app/(main)/admin/edu/course/chapters/page.tsx d61908d659f65687d11f381c51196113d70e5463dc34260a64654a36fad043c7
// input: apps/web/app/(main)/admin/edu/course/page.tsx 185e42878a6960c339389673a2ba88db6c7a3638f2f7060e10a1ec13cc814dc2
// input: apps/web/app/(main)/admin/edu/course/pay/page.tsx 4b059167e6c3169e6e827b4e136bb7999818ad694510eba3069d741868ac25a5
// input: apps/web/app/(main)/admin/edu/course/platform-log/page.tsx c12e1a45a696fd33018393e41a439f490947224f39393eda104cc7d1b33b783c
// input: apps/web/app/(main)/admin/edu/course/trash/page.tsx a469067b1ef0bbc97be74d2b042d3992efc0956893d4e208aa30cb9b918651ca
// input: apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx 5d0b2e167448f4ce40e5237b0240d44e2caa44d86f47af98010a84bb37424a56
// input: apps/web/app/(main)/admin/edu/exam/categories/page.tsx 397bad715076f7adbc8ceaa8ab5889faef70d4dac26af9bce3343414f29ad7bc
// input: apps/web/app/(main)/admin/edu/exam/grades/page.tsx 7ef6fd3d1f7e2f4a8666f2a3ccd3b745944ae44e6bd0e4568ca35cd72eb8bee5
// input: apps/web/app/(main)/admin/edu/exam/page.tsx 25ccacc23004d2087956accf99a5e4f112838a7c070722c9cd6c6ae7d7507c40
// input: apps/web/app/(main)/admin/edu/exam/papers-manual/page.tsx 080650d55bf3106a40b9f859ff35eaa95cd650af351da2bc006f16363fe595ef
// input: apps/web/app/(main)/admin/edu/exam/papers-random/page.tsx 9d94014a5099584c35756107d833122380a076dd1b7976ac50530e5e7c4194d8
// input: apps/web/app/(main)/admin/edu/exam/papers-template/page.tsx 6b0f938a278b5f247dfcd6da27de746cf1e4e70c148c6840d896fb4f63f6c23e
// input: apps/web/app/(main)/admin/edu/exam/questions/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/exam/ranking/page.tsx d8dc579a90f3b2f981e5764a2b46a414b4fdf3ede4bcfe8c09200d66f68188f0
// input: apps/web/app/(main)/admin/edu/exam/records/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/finance/invoices/page.tsx 34cdb8246637ac26bb5c97a046d3d33fb828e5872aaf27d964d2426e95b61eaa
// input: apps/web/app/(main)/admin/edu/finance/page.tsx a14fe75401cb2a2c96d8a24a0cc497b4e632c1dac55f1f081d8b956e566c47ef
// input: apps/web/app/(main)/admin/edu/finance/statistics/page.tsx c134a3ae492d9f2584800c3c121e85ee8b1578f77bafcb05d86824e8b03fce6c
// input: apps/web/app/(main)/admin/edu/learn/community/page.tsx 1e63c2a67f5f7cc46adbb36e7520f9071d4f96d3dd86772abc5ddd6111b20494
// input: apps/web/app/(main)/admin/edu/learn/homework/page.tsx 1659956f4f318c13daf7ff61fc61d3d02736c384d56c4ef182cac3acc3a3816a
// input: apps/web/app/(main)/admin/edu/learn/live/page.tsx 62d6bc74c8243c792920eefa396d59250b616008aac940ec9b95645d55fbec2c
// input: apps/web/app/(main)/admin/edu/learn/maps/page.tsx cdcd577b7af30c86b90a0d2ead1f5870487091ececbd28aa221ec41e10480c8e
// input: apps/web/app/(main)/admin/edu/learn/materials/page.tsx 2c863949333a1fbdd4da8c24750e15dc2addeedb23c4433709168e9157f095a6
// input: apps/web/app/(main)/admin/edu/learn/page.tsx 48156706088af5b2161dc6318cdf95fbf9b7ab8929bf21f8cb4097568f46de59
// input: apps/web/app/(main)/admin/edu/learn/plan/page.tsx 261bdd3045dfab4669998af4ef6d0fac815d6f907c97a791034816c9ee10563e
// input: apps/web/app/(main)/admin/edu/learn/recorded/page.tsx f96e193217b74e6107b0d9e4de1872bb4b0a661690808a0657bbce3068786762
// input: apps/web/app/(main)/admin/edu/learn/records/page.tsx 917e776ad67b3365864dd25764ee29bca676eb0c76825ce1ebf8dfe8f8a1c684
// input: apps/web/app/(main)/admin/edu/learn/remind/page.tsx 05a87cc39ba833e84942d135716e88c34bf032560df2efadb469eb061bd69ac5
// input: apps/web/app/(main)/admin/edu/learn/signup-batch/page.tsx b21e98a9218a86499fe4fc64413235fe6570e19cfed8225c81e68330c7c8588e
// input: apps/web/app/(main)/admin/edu/learn/signup-batchlesson/page.tsx cb2024dbf3c5d40e9124ccc23bbde4a7718ff6c510f5036b31a6ada83c9319e8
// input: apps/web/app/(main)/admin/edu/learn/topics/page.tsx 6d230468501ede4be33d760f816e93117cec126554875a113dabb54aedfbda35
// input: apps/web/app/(main)/admin/edu/organization/page.tsx 0bcd8083a5572d5daa85e2423138cf592e7e735ce50c4f53298f08e557022509
// input: apps/web/app/(main)/admin/edu/page.tsx 2290b7d68996c10848688d6912b59897cc372f3c19828563287736b379dc4a9e
// input: apps/web/app/(main)/admin/edu/platform/page.tsx 16c6d23908205e7c996d6f5aa193c486d81caf4a76f2edaf1679b174d5882968
// input: apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx 6c4b6cd5b88ed1326068c9f46761caf430807714cb11c124111ba67b5966f450
// input: apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx 3889d81115ddd4a37dfdea75efb97a85f82818c68947eabcdf1ffd1f3114cffb
// input: apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx 4e81135798f0ec12d299577aeae38ca82049253b651b5631e3aaba44284b6f10
// input: apps/web/app/(main)/admin/edu/reports/signup/page.tsx b1d36ffc9a2ae4d5680e9b4dd73ff5ab5e7844f4fac6b95191e29822e487f12d
// input: apps/web/app/(main)/admin/edu/student/detail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/student/levels/page.tsx 8d825db45df7758a97b40ad03c119db692ca6b7e15dfd8143e799f3e8a334926
// input: apps/web/app/(main)/admin/edu/student/page.tsx 4e1cef2fd65c5afc6161ab420fd2da883bc7454915236976d9fff59b1277624a
// input: apps/web/app/(main)/admin/edu/teacher/detail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/teacher/page.tsx 83e0321a7bacb7aca375fa7593372f41ec02d27f4be192e89382b582aa57cd8b
// input: apps/web/app/(main)/admin/edu/teacher/review/page.tsx 5b0329b7cdb8c09ae9e2a70869974ae7ff9925ff5d3d44331ed9cbfc7515a09f
// input: apps/web/app/(main)/admin/edu/user-platform/page.tsx 8816a0051709bc6db945df75a808271c3cf1559fcc580abef294580f6ab1a46c
// input: apps/web/app/(main)/admin/edu/zhs-identity/page.tsx ab66d5c2f61eba3708c893607ed2178657d44563838ddc69e64f65bf9d48eed3
// input: apps/web/app/(main)/admin/error-dashboard/page.tsx 34adfd66298b215759d0d49998a5a20fa6a7e2f0fc1c06f4f1efa6123047af11
// input: apps/web/app/(main)/admin/event-bus-monitor/page.tsx 2e1188eb3357f3c14ac75087f57b117d7c085175c4a773cedf1f8159b9545c4d
// input: apps/web/app/(main)/admin/events/page.tsx 2742f0c93b29213e9c43ac795cd9d01458ebebbcfdc3aeb37589fb38f6d90527
// input: apps/web/app/(main)/admin/exam-marking/page.tsx 0942e302c0e96ba62c0ac0d2fa34997ad136bc4c279b34024d2364fcb1027a3a
// input: apps/web/app/(main)/admin/exchange-rates/page.tsx ac8762c0ba4a408406d6f8b9544fbed4e1da1555e1d6069c417ac1e9f56afd12
// input: apps/web/app/(main)/admin/feedbacks/page.tsx d3ef5193c4ab78df841a2f637669715294fcbf734561b76d367fa68b178ed91f
// input: apps/web/app/(main)/admin/fin-accounting/page.tsx c2e8bd576d0658fc2163c6a8b6e5ffa7ec8ead72f8613aabf05baa65a4bcb9a3
// input: apps/web/app/(main)/admin/gen-apps/reports/page.tsx 5058133d5352fd8cc8ee1de2dc797478f42a61c9d7e4fa47fdac0968ea9d92b4
// input: apps/web/app/(main)/admin/gen-ui/ai/page.tsx 415ab3de710b53e3c1af0a90bfc54f935914b91a56d46448eb9b6abcb405df4a
// input: apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx e49c054ca95c7618c9c21946b32a506359e03906013429c9b557987c243c6af9
// input: apps/web/app/(main)/admin/gen-ui/drift/page.tsx 8c645401316d90ef3797fdf64e8b5205b65b1e836bb48a5f28301ad5241f844a
// input: apps/web/app/(main)/admin/gen-ui/page.tsx 56c31d0817a2e36d6efef68265708e3b3916fa1f427b17b7b28bf4030826c2fb
// input: apps/web/app/(main)/admin/gen-ui/preview/page.tsx b98018f5f692e022037b87c3fe9625af6a184d6b84d81ac876596e97b696c090
// input: apps/web/app/(main)/admin/gen/[specId]/page.tsx 8e43ec4f889985d8853071d4d578184d1af94bd7eaaf9fbb2350908eefa859f4
// input: apps/web/app/(main)/admin/github-app/page.tsx 8cc1b38bc0fd46f7b16e64914cad9cd343bab68d55b81299d5ab6c4364a9a6c6
// input: apps/web/app/(main)/admin/gray-release/page.tsx fdc1598ca3a224adb2be9570fdc66473f889ef5779f920747b1193e3e55e7b7c
// input: apps/web/app/(main)/admin/help/page.tsx 6355809b60167e903124855dfad930912fc86c3f224ca3ffded662a40c5c91c1
// input: apps/web/app/(main)/admin/home-schema/page.tsx 5740e5ac62055c853de1204fc0d3efd6e1d6737fae2a0219db53873a5fa157de
// input: apps/web/app/(main)/admin/hr-approval/page.tsx 766ffdb4dc1e8a05d427cb5d2bf5ef556d02dc3e6dcb73a01ec42b43107e85e8
// input: apps/web/app/(main)/admin/hr-attendance/page.tsx 3b28aa5dc543af31846a0a41f0a67c1a3ce2be3d3f45639a7e036007e88ddebe
// input: apps/web/app/(main)/admin/hr-data/page.tsx 9337b99e986bc6fa27d93cd84a74a422602031f83c406947bc1ee4671cb0724a
// input: apps/web/app/(main)/admin/hr-lifecycle/page.tsx c54f8b4a014a688eaf4e85a0bd9633ff76b66dd5b069a129db40834692777b75
// input: apps/web/app/(main)/admin/i18n-dashboard/compare/page.tsx af714ef9771445b84fef8820396321d3a7bf35b74361c260ccf04e5b26fec61a
// input: apps/web/app/(main)/admin/i18n-dashboard/missing/page.tsx 427b93ee9f194e78a9d3c94bd2f833b60141ca027da2ae76d34bd8f7c4825251
// input: apps/web/app/(main)/admin/i18n-dashboard/page.tsx ee447571c9a6b1fb247bea96b19197532dfa690e4be877e29d7abe59d9ad2ea3
// input: apps/web/app/(main)/admin/identity-proportion/page.tsx 55a736c7e6f1172b6028455881191da6aabe42357ea1438e320a2633c77f6600
// input: apps/web/app/(main)/admin/im-channels/page.tsx 186fbc488dcad0bab1a1ad4b7c7ea52355a0dc43c16e5089c65ac6058a17f467
// input: apps/web/app/(main)/admin/integrations/page.tsx 9b1cf289f15de6094db2780e0ab72231f3771270b0c4a56302669453840c581e
// input: apps/web/app/(main)/admin/invoices/applications/page.tsx ba03f9d2fb147feb5b400db983a8a31d997f869adad67588c5cb846cce4c1fd7
// input: apps/web/app/(main)/admin/invoices/titles/page.tsx f29febc234918e8bc398637681cd820ef393e78cad532fea4e39ba2ca846586d
// input: apps/web/app/(main)/admin/knowledge-rag/page.tsx b769fe727875dea1966cdd0f4656f69c8616674405c79f075bee83054453bfae
// input: apps/web/app/(main)/admin/live/categories/page.tsx 79a1cc0d600581d79efe1e5eae26dda54b56022bb74b0c14a35dc2d30e72a892
// input: apps/web/app/(main)/admin/live/lecturers/page.tsx 009674ee0c54e177ddeb926c5e8bf68b42d68bdfb9b0c3485f1a015487d0da78
// input: apps/web/app/(main)/admin/live/page.tsx 2b1ae3cedd61bd2a412d7679ce682db34bd4a858e6e952dc59664b84e98b86dd
// input: apps/web/app/(main)/admin/logs/page.tsx 2055625b4faf67e45a6e6d23c69e0c9f929c30479913a73f1caca8ae6d47f8e8
// input: apps/web/app/(main)/admin/lottery/page.tsx d9a9883eeb62da65fea8cd7d8f523df0f176554a21e42314e20bf957df2fc096
// input: apps/web/app/(main)/admin/member-groups/page.tsx 4a2f23ac3b4ce383a42a123b06daa17671a87bbe18601888554b7663a984a570
// input: apps/web/app/(main)/admin/member/blacklist/page.tsx a54d48eacc5ff59ca6171c5eb1467806fe87649bbdb6a681dada79acced9776e
// input: apps/web/app/(main)/admin/member/companies/page.tsx af27e3359e8f36d7557cea171abb5efe6e496654a39e680212e48b2c6ae2dfe0
// input: apps/web/app/(main)/admin/member/company-types/page.tsx 8735f673be2045ebaf2b408f7e350d67018c40f48decae729d2d0e6931509836
// input: apps/web/app/(main)/admin/member/departments/page.tsx ba7af1a4959cd340c1e50a4b89a0e8daead913c63134be412a1b0e4bb8c76b64
// input: apps/web/app/(main)/admin/member/logs/page.tsx 7df9b3afd751657506e05cf41fe45747238d18c4933be4b8ff703f7e59e0b054
// input: apps/web/app/(main)/admin/member/unaudited/page.tsx 01fd3c79870f856604ccda9a6c69923bae80fdacc32d564df53d65762453c975
// input: apps/web/app/(main)/admin/members/levels/page.tsx a970a68a27410f9ccfc2839456a06a6bed144159ca96d23f6a444d2b21ce01fd
// input: apps/web/app/(main)/admin/members/page.tsx 0cd73be6610fd3565dcdc2b2b0489b381cdf763f3bbd6c8d76476fd7c5c164e0
// input: apps/web/app/(main)/admin/menu-permission/page.tsx bc8b14d2d5a46f4cc9da1e9cef29da87dfc047dd2335a5aa236439c22071e538
// input: apps/web/app/(main)/admin/menu/page.tsx 4bec2f8ceb5d3964b47a0d93835445d87be1ed1b0b17774fe6e830616a9af53a
// input: apps/web/app/(main)/admin/message-overview/page.tsx 00df077da69612e7cfb4ac41310a8dc5a36b8098d3674089bea19be290634b32
// input: apps/web/app/(main)/admin/meta-learner/page.tsx 85b0d138a2ae5286caeb32af93c2d9ba571767145b9ab8edc8296ab75d97b526
// input: apps/web/app/(main)/admin/mobile-adapter/page.tsx b65b93139585f0e5b472dd03e97e7276537536078b312137222dd08f5df0d0df
// input: apps/web/app/(main)/admin/model-pricing-console/page.tsx 5334e800e33ee3fd1c1f6295f2eb2fba740a12146d4c99ab4796f430ebe14cef
// input: apps/web/app/(main)/admin/model-pricing/page.tsx 492a3460a2303e9ff80b76387354fe008f1ceef9cfefabc6c170c1ea713a99be
// input: apps/web/app/(main)/admin/monetization/page.tsx 95b21d5608989ae4f9b36bbc016b377ff654e27fde06c956c8d3825b5370b307
// input: apps/web/app/(main)/admin/monitor/alerts/page.tsx 832f09566dd28eed0e47551521ab95b44a2ce95916b94a1e12838e40fa05f63e
// input: apps/web/app/(main)/admin/monitor/dashboard/page.tsx 9fc8bbdb989bc391cae4d9ae3bbdffbd227fbf52c6c87dc8dee7b6f46279cf6d
// input: apps/web/app/(main)/admin/monitor/funnel/page.tsx 8456398dea577f8deb2d134354307dab842d5b04edd14864865ec446f6fd598c
// input: apps/web/app/(main)/admin/monitor/panels/page.tsx cff3a5fe512dccf42c984b72e2231cf914ccf043c7d13015e7ea74334d763eda
// input: apps/web/app/(main)/admin/news/categories/page.tsx 1d75475391850a660290ffd021ad2a140f4c84a6418ef73a9a9039d5c698e26a
// input: apps/web/app/(main)/admin/news/page.tsx 16ab7278959fa0c9e42b5cd314bc5fb5447136d759ef4271c22e9b7ef5c31a5c
// input: apps/web/app/(main)/admin/notification-channels/page.tsx cba125dc58a821889d63fed9aea7f039ace8115594a9f4a6533a6e6fa13a9dd4
// input: apps/web/app/(main)/admin/notification-dispatch/page.tsx 031e75e7eff4e90844d4fd039bfb75dcba0fb67a04d8081a8a95440a9ef3b0e9
// input: apps/web/app/(main)/admin/notification-logs/page.tsx 8c2bcd035cb90a03d79e805281c1252d6b12e6dc19810b32c720efdf9793cde0
// input: apps/web/app/(main)/admin/notification-preferences/page.tsx 6583d039b3cac8bc779d317fb46621f7e96d41984f48ee1c5378bf3232fbf223
// input: apps/web/app/(main)/admin/oauth-audit-dashboard/page.tsx a6acf593a8e575b3fa9269fd1508d7e9776156bf3d49c722785c91987663065d
// input: apps/web/app/(main)/admin/oauth/apps/page.tsx cc749a57cddc6e3ae2544c0d00f4770c4347ef8bdac3258733c819bf386e139d
// input: apps/web/app/(main)/admin/oauth/audit/page.tsx 4d48872dd572ff66b621d14b984ed61109135e5bd7f6c9c4db04dd79d953d8c4
// input: apps/web/app/(main)/admin/oauth/tokens/page.tsx 66de8ea76813796380ede149de7d3d2769067e941875d045906210869cc2577f
// input: apps/web/app/(main)/admin/online-users/page.tsx d94708278047fe9801f8497f6906df0db2297815aa0d79d0c2d40804b8225d8e
// input: apps/web/app/(main)/admin/orders/page.tsx 3f51b70219e198cd6479b426c2a1214b6559da5c1c3dfdf62b30ac0ce523e56d
// input: apps/web/app/(main)/admin/org-governance/page.tsx 592e4e496809160de42ee00db78e74b2363dfb17b91ae5ece4c3957eb88910e9
// input: apps/web/app/(main)/admin/oss-config/page.tsx c198057881b68b20c3a56dc956c712924b49951436815ff8ccdc398e95bd870d
// input: apps/web/app/(main)/admin/oss/files/page.tsx ab46333334265fbc598f9988021fd74f59a08fa45d43bf2de3d6f1f3f35c87ef
// input: apps/web/app/(main)/admin/oss/page.tsx 58b73d86351998edfc6ac9f30d4d773bf958e7f0ba91042217f57b9ea8dc1084
// input: apps/web/app/(main)/admin/page.tsx b4b2ed0d334eb372eb332a8306cadeff1bd61ea1215ad0ff090fc10d2706f840
// input: apps/web/app/(main)/admin/performance-dashboard/page.tsx 6b6b0fbfcd04871b821c4367686acbf9e1c3640a436fdb6161ff81118bcae822
// input: apps/web/app/(main)/admin/permissions/page.tsx 98ccb07b3b1208dde796d9edba7853a45b9444a6ef0b456229d96324ce4fbc70
// input: apps/web/app/(main)/admin/plugins-stats/page.tsx 71bfffa5fa383b3f9d1de8573258b43936b9e05211a3acf358c1f5dbaac6be60
// input: apps/web/app/(main)/admin/point/page.tsx d23d2e2ca54bd28adab8fd8f0421197ec96ccc5acf121526e449610ecc56ab58
// input: apps/web/app/(main)/admin/point/records/page.tsx 55af7c717142cf7d1f99f97c987b785863e7ab613b619d9a4906419c6811bcb0
// input: apps/web/app/(main)/admin/point/rules/page.tsx e0ac619f861026e8cdeff1d3f84669e7e6562f9817d69b98963f14cab4a4b809
// input: apps/web/app/(main)/admin/points-mall/page.tsx 570d51fd3f4573f1b76d67c8706aae5465f4b9a8b8e3da2e610265c081043eab
// input: apps/web/app/(main)/admin/post/page.tsx 9f7a4542a3fb24f9ce0bf1f1eb870d72320a46ba6899653d4442fb45fdce8b24
// input: apps/web/app/(main)/admin/private-letters/page.tsx 93166118a12665006724252ca3d1dde15246a90dfad91a4e5cb46d8d84c72549
// input: apps/web/app/(main)/admin/product-identity/page.tsx 09e52bc20ea798a9206fd30486a1a6a89f24847f8f7e6b361520421c32788b98
// input: apps/web/app/(main)/admin/projects/page.tsx a79e62ffc9b334f5c1343e1ce78b291214d34113128fee197b4c71575b383d4c
// input: apps/web/app/(main)/admin/promotion-rule/page.tsx fd31c6aa70dd31be0e774a96f3ab4a3fbdb4a98473d88ae05783a1d778ca14da
// input: apps/web/app/(main)/admin/providers-health/page.tsx 440952850adee619da51653882135b0ee3ea4a0a52ab07f13114c94bbcdf62f0
// input: apps/web/app/(main)/admin/realname-audit/page.tsx ca06f23d996514f149b05e9a18f84d6c62474f1ed1da6c315af374d88e845e3a
// input: apps/web/app/(main)/admin/recommendation-config/page.tsx 8de59fe4c7dd1ff03140914423c291b6b35e2434824c05472cd15e6df5ad8aeb
// input: apps/web/app/(main)/admin/redis-monitor/page.tsx 99f28b62a4868e419570dbc1a8c20b34c2681121274cb91717a6df17e0e47973
// input: apps/web/app/(main)/admin/refund/[id]/page.tsx 4f59dac8a3a1c8070195e179f88ee57dc1024c88d59d0fec3e7107d0b4d0dd36
// input: apps/web/app/(main)/admin/refund/page.tsx 6ef8b1384ca401e540a20eb0607e45386dba653255324d61d7f328cf1c6f1061
// input: apps/web/app/(main)/admin/relay-param-ops/page.tsx c5711c0c83d9df1a40c33ed78192fd820df163b4735cb0ff8b3a8fd3f875d218
// input: apps/web/app/(main)/admin/relay/account-pool/page.tsx 81198db5e858e09a3e2524637c16bcd2d2b1c84010b35165a0f5cf5fa07466b1
// input: apps/web/app/(main)/admin/relay/alert-rules/page.tsx ed1da1c6f690cf18a106c5588705e13c84942964bc74afb5cb1d9ed0a65d882b
// input: apps/web/app/(main)/admin/relay/auth-sessions/page.tsx 2d1253b92390d795a1fc1f9cfdc383c5db61e529407456432018f8439a65e462
// input: apps/web/app/(main)/admin/relay/capacity/page.tsx 2c99e8ef8473e2a7c0419e551168fa5d17148afc2b013123fb987c746280d506
// input: apps/web/app/(main)/admin/relay/channels/page.tsx 6d7ec8f410558dbf735698a62d8a47424bf13ff244b0b768819f46abe87c57ba
// input: apps/web/app/(main)/admin/relay/data-management/page.tsx 9777daabba2f2e5081c745dd5a59802c8c53d5f83fa7889fa08f0d4d4dc67e69
// input: apps/web/app/(main)/admin/relay/discovery/page.tsx 1aa3c763a142ae352024ecd12ddbacb604808aa3410931ae6ec34b19f29a69c2
// input: apps/web/app/(main)/admin/relay/enterprise/page.tsx eddbf1212d5f3e7fc4d2556d9fb13114eb561c76cee13530f0ac9ee8f825e79f
// input: apps/web/app/(main)/admin/relay/error-rules/page.tsx bbd0139f8c2dd86a34ca3064162667428e2275b721f616586a14262200bb7e72
// input: apps/web/app/(main)/admin/relay/insights/page.tsx 3d1a4c18e87cdd3b1e51db032785be1d09c6dfd04597dda3f415265aceffa2fb
// input: apps/web/app/(main)/admin/relay/key-pool/page.tsx 7d2928ee03408c27ad0d1d81acc6314bba98156e716365f46b8754f820789e5a
// input: apps/web/app/(main)/admin/relay/key-scheduling/page.tsx 5de73a22b5dc8f4bf58fb04f2db02eb96b6fe47f255ae53dbd3db10bbf90fd69
// input: apps/web/app/(main)/admin/relay/logs/page.tsx 4c34acae07c32fe1233cdb65c7789c1dacf9352dbdb46ce6e49a62235911492d
// input: apps/web/app/(main)/admin/relay/models/page.tsx 35a73358539c0156d74a8c240a2a35f6138a2389019815381c1b5bf9fe9b63cf
// input: apps/web/app/(main)/admin/relay/overview/page.tsx a05053ab372c3b7c8e2341fc6ebc9a84bfe000ec6a1074c7be54d064dc225aa8
// input: apps/web/app/(main)/admin/relay/page.tsx a4ca5c7a2620768d37181dc9abae662cfd0f34d2912976175792d152e3a212e7
// input: apps/web/app/(main)/admin/relay/peak-pricing/page.tsx 3c8423eecc9bd49b6af9afc44079a55535dc7382ce3e03385b5783f62a374538
// input: apps/web/app/(main)/admin/relay/plugins/page.tsx cb537e3d95c804161e6635d8a7a2e5aa91d2210801c7ddd4bbbe32b9957ef6f1
// input: apps/web/app/(main)/admin/relay/prompt-audit/page.tsx a71f571e6021127d15631eb8d5871991c1302f3e2bc0794d571256685c6add5a
// input: apps/web/app/(main)/admin/relay/tasks/page.tsx 0052b1ade5a885133b53468c0a505fecd3577ab0ba58daa9c793a73e0779b1b0
// input: apps/web/app/(main)/admin/relay/user-attributes/page.tsx 32c4e873d1c0deabbbf8afbe910c38b9fadf935806bbad850f278a90b53c3839
// input: apps/web/app/(main)/admin/resources/categories/page.tsx 5af796cf40f01c11940a753a905928e27857f80e742a562ebeba8bea6a6c9f79
// input: apps/web/app/(main)/admin/resources/page.tsx b455032a36c53d3c4699bf02a5080c3c0b4c91a7101b0184508c9a8402d47897
// input: apps/web/app/(main)/admin/resources/product-categories/page.tsx c18a020fa768c73eb3a0b056deb055ca0569d4727e4992496145c6a041e2cf59
// input: apps/web/app/(main)/admin/resources/products/page.tsx 4065252b8ed5ccb056c565ab5f42930efcdf2c664b9b1ec15e8718024fe61b40
// input: apps/web/app/(main)/admin/resources/tags/page.tsx 1080db23c6e4dadc47ca26db3be46c54ba4fd60cf119501dfd21ab3674aefcd1
// input: apps/web/app/(main)/admin/revenue-stat/page.tsx 80d8433e43d0032f604748157247efe5730b0baeab6297ebec5910bbc5423902
// input: apps/web/app/(main)/admin/roles/auth-user/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/roles/page.tsx ced58c0003343d4d614bce73736712f709e6a51d94c537d0433775f3e7a7a133
// input: apps/web/app/(main)/admin/roles/select-user/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/saas/[slug]/backups/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/admin/saas/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/admin/saas/certificates/page.tsx ea2bd505b7484bd929a76dd7393816384997ea60e6fe7a36db763bb0c2883c16
// input: apps/web/app/(main)/admin/saas/metrics/page.tsx e5c538bfc2b60180cf5669ed0d474a5d545902ec709f076a44105e15c88644f9
// input: apps/web/app/(main)/admin/saas/page.tsx da3a52d583a9895b743c46e18be14643fb46ca000db1cf15f80a0eddbd4b65fd
// input: apps/web/app/(main)/admin/schedule/logs/page.tsx 5a6a124edbac35901f6ce11d49cef26f9131c06e2b46c908d6c95b73742cae4d
// input: apps/web/app/(main)/admin/schedule/page.tsx 0f12968f53307d872b47527b784faa8aa6c9c44a546d156e98f3b1044b392463
// input: apps/web/app/(main)/admin/search-hot-words/page.tsx 044b93b20ff6776e2d22cff3ccd021d0496490fa4cdc330bf48b2625c6c147e3
// input: apps/web/app/(main)/admin/security/anomalies/page.tsx 4f3ce6bc195c0bbb138d8a926c8534742fe0640f2aea7950eefce3c60629e643
// input: apps/web/app/(main)/admin/security/ip-reputation/page.tsx 90a28f4f466b975fd55b1edfaad25961df11039c172da8e8108ac99c469b31ed
// input: apps/web/app/(main)/admin/security/threat-dashboard/page.tsx 0fa26d70ff1ec5438c269b1c8273c941c409c3e1ce8254a2dfa4caa7dbafc9c6
// input: apps/web/app/(main)/admin/sensitive-word/page.tsx 80f24dc80f7998a85611280b775e3f13d31890608f3d7ecce21b471415993bfa
// input: apps/web/app/(main)/admin/server-recovery/page.tsx ea75b75b6a97748f932b7955ff81e0078d200b97d33047ecfd4e327542a8375f
// input: apps/web/app/(main)/admin/shop/funds/page.tsx 34b9e89b96a47f6627cdffc75c6036fbd0efaa4568cf576a4f18d226257c74d5
// input: apps/web/app/(main)/admin/shop/products/page.tsx ad1994c56a204d140d880ec9b8c7749a2edd76040c0bc905b97bfe7ba8beb8c6
// input: apps/web/app/(main)/admin/shop/withdrawals/page.tsx de19a625210bbeda4ac752446ad6c8b71ea2f79b6d54c789c6e186485c38ff40
// input: apps/web/app/(main)/admin/signin-rule/page.tsx 234f00d4e37294fe89882b0fbf63c52ef9b3cac9741b50907fe614b612493b17
// input: apps/web/app/(main)/admin/site-map/page.tsx 61f97cb1c8c89eda8fb25cbdb0dbff97fb00638666077dcc1f366d08dca4101a
// input: apps/web/app/(main)/admin/skill-batch/page.tsx 9a1620a9a238be1032e16df66e8d54b3884467e63ab48bb0a7bfb389ad2d9370
// input: apps/web/app/(main)/admin/skill-categories/page.tsx 76931b223238a230ec4f255544ea810a852e696531286de049940e37a5e286e4
// input: apps/web/app/(main)/admin/skill-market/page.tsx 57e68f0d82047e4cf055e830ec5700ab56bed76b28afb8507e70b04b0d071e0c
// input: apps/web/app/(main)/admin/skill-stats/page.tsx 341d25f42f96f68eb6d4b2e33098f9b437294fa08f2f5fec54806456e452b427
// input: apps/web/app/(main)/admin/skill-versions/page.tsx 13f5ec31321b080140784d8f06826b4cbc04866ea9cd878d545669d064ccc722
// input: apps/web/app/(main)/admin/skills/page.tsx a384f428eccaa8784d1c6d265fdd1020b11cbdfbdfb7fcec18b9f190c2e96888
// input: apps/web/app/(main)/admin/sms-receive/page.tsx f5b4ad2e0cca727a1391f81605f83dc5c47c5ad42d2fd673811fdc91279066a3
// input: apps/web/app/(main)/admin/sms/operations/page.tsx 8e345a56806f4e5ef10698ef06c0950626ad31275cd0a13c568d8e2f62eb8f7c
// input: apps/web/app/(main)/admin/sms/page.tsx 37ab6a666d5afc20799c63be8e1dcd5b7847285fc6c27dc412b3ca9ee135d1e3
// input: apps/web/app/(main)/admin/social-insurance/page.tsx bfe4b62b9f9d0385beb449b135ecbac2403e7657ba67582f4675214e2b8d0283
// input: apps/web/app/(main)/admin/statistics/page.tsx 17f13adc615e158983c087d0e1ac0a6fa141f1e06f3464b249af06766f2f8444
// input: apps/web/app/(main)/admin/system/login-logs/page.tsx 0cf9c0cabbd43e39019efbca5cdc689267c308d69a8d99c1f0000ebef08113f9
// input: apps/web/app/(main)/admin/system/monitor/page.tsx f7e28820c2871785dace6514cdefc4a17f08c630a6880d3db2e39a383d6624f0
// input: apps/web/app/(main)/admin/system/operation-logs/page.tsx 3f742f5ea674ffa44c678f7815b0d429ca2cb402a8433488ed719c4adfb2f629
// input: apps/web/app/(main)/admin/system/tasks/log/page.tsx 80c1aca4be71c6e87d79cdaf719448d2f0e54c51b7f9f2f43f1391b33c344677
// input: apps/web/app/(main)/admin/system/tasks/page.tsx 4cb5937cc44cc6f75e2873a3c68a8318f71500a6deb774719996263e8a863a71
// input: apps/web/app/(main)/admin/tags/page.tsx d10b85159d20f07c17c5f57394dcdf2a16c86c9147a55fadf7af6180ab97ce8e
// input: apps/web/app/(main)/admin/task-developer/page.tsx 7447ff13c1b1a924ee2508ad3fcaeb5fc6cea4af3ce82756e76e6981dd74a2e0
// input: apps/web/app/(main)/admin/tax-session/page.tsx b8bf8aaca17fe088f4f5ebb22235a1f3d6803d0dd35ca071ebf2c24bfc0f5074
// input: apps/web/app/(main)/admin/tax/page.tsx 1497f25a3779c7d077fe65657c9cf944dc535ac2ffa2b4f5ec868c1add3cc9bf
// input: apps/web/app/(main)/admin/theme/assets/page.tsx b03846274d20a4bb9f0e09793065bc38eae078915dd3e22fbea149450ec16269
// input: apps/web/app/(main)/admin/theme/colors/page.tsx 2fd9afca4b8f2cf6281449af604c62c24faa15d6c193324b07bf03b0eb82cd48
// input: apps/web/app/(main)/admin/theme/create/page.tsx d14b39ab590ae30c683fda26a22835fd992e3787e95d1d4f34bca4b403f6e9a6
// input: apps/web/app/(main)/admin/theme/dark-mode/page.tsx 4c4537f81963cd5b9993c1e95afe90b5cb5defb7f59dbff8bde31af183e7522a
// input: apps/web/app/(main)/admin/theme/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/theme/export/page.tsx a09404901f1e5477de9f0cd0dc5bda0289f2ec59fa328c23de0b51335fc89ce9
// input: apps/web/app/(main)/admin/theme/fonts/page.tsx 7fb7a570c01b3cb6150aa973ae9bbd3a5bfe934afd18fdbe8d3a0de688718aa3
// input: apps/web/app/(main)/admin/theme/page.tsx a2efc718c055c4457e789bc5698f08eaee97db0d9b6375c6d77ffcb9ac7597d3
// input: apps/web/app/(main)/admin/theme/presets/page.tsx 2832979e125ac6baf7d49b2aa101f4b0ed95a249248c0665a1f0c982c8610e2d
// input: apps/web/app/(main)/admin/ticket-reply/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/ticket/page.tsx 946346234296c07be4352375345564b9f07df293cc8db32789a3a16f844e2e0d
// input: apps/web/app/(main)/admin/tool/gen/page.tsx b7268039ec0d2b0f5faf9efa03e980cab3fcffeffa1d6fcf6b1dc75a06c44048
// input: apps/web/app/(main)/admin/topup-config/page.tsx c6a808bbbfe2a925e7d02d6806e712d387b0558369d77a58a1552d4ceb60b97b
// input: apps/web/app/(main)/admin/unauthorized/page.tsx 4534bfa44f79ff8e2bf13b2a2ad26b24f0684283af672059d518f5eb21b3af42
// input: apps/web/app/(main)/admin/user-agent-assets/page.tsx 0fe240be5fe71548b44d42baa8a3b906430b49b1005137faf0845012660e4e41
// input: apps/web/app/(main)/admin/user-agent-audio/page.tsx a43d49b6eb232dd277ef3896fc3a483ec71e3efbf556250b613c4719e93bd491
// input: apps/web/app/(main)/admin/user-agent-context/page.tsx 0d2802ee67f5166c82a1d589b40f0f5031986b4d87e68a7cc8d5ea854e100dfe
// input: apps/web/app/(main)/admin/user-agent-image/page.tsx e4106bbc18b06dbb384f7767c88896a532e0ffc05ad940a77368aa48c3f1b920
// input: apps/web/app/(main)/admin/user-margin/page.tsx 1494b33a8853b7697e4c798738fa06d9b997088991bfd100da9e9bb5e6865890
// input: apps/web/app/(main)/admin/user-stat/page.tsx 97c1cd68f61da692e686a2d0dadd0aaca43e9e3956b89d67dd587954f5da76ef
// input: apps/web/app/(main)/admin/users/page.tsx c767a27cf54ce165465d9ba64efecad23ede0eb84294961f4a778c72cb713eef
// input: apps/web/app/(main)/admin/video-logs/page.tsx 91805c108159a674255a730b05bf2ceefa9e2595efdb8d1bd47254c54addd9a9
// input: apps/web/app/(main)/admin/vip-enterprise-leads/page.tsx df22cc3e419bd9bbed9850fb545c46e1d5e336b3317035bc250063fb3a3c1070
// input: apps/web/app/(main)/admin/vip-funnel/page.tsx 762f09a0f1fd01cd4518170d8beb6fce41746dfce91bcebc1d5d1f620b79528a
// input: apps/web/app/(main)/admin/visit-tracking/page.tsx 8488a438b9b6da4f033ae07526c71bc81d82aef25d26b84b08c0ec4b2c17cf80
// input: apps/web/app/(main)/admin/visit-trend/page.tsx c8e79e14641d9d8c4a1c874bb3e7e2043ccfbf6544ce56f559c152e6ad5c8956
// input: apps/web/app/(main)/admin/wallet/page.tsx 8a202e988367afd70d9282fbe6646cc3a6adae6872d19ba4880bc7dba92b7785
// input: apps/web/app/(main)/admin/wechat-hub/page.tsx 83b71c39acc048a06165b74a7735c5ac2e50047fea4252db12d2e7634955cffd
// input: apps/web/app/(main)/admin/withdrawal/page.tsx eedf46a0fad4f109ef8966a2e33beec34121a13f491fe9527309a0df517bbea2
// input: apps/web/app/(main)/admin/workflows/page.tsx d688e764ad63eafed37fcf0b5a37b9b0f88bf2c319574c2a440a140262d19b22
// input: apps/web/app/(main)/admin/zhs/page.tsx 29b6e90ffd96cac1acdc1a20a7d30aa46f1066bbc44dc4e52de6a59b693a57fb
// input: apps/web/app/(main)/agent-canvas/page.tsx 07ff4c2ec5af519361179af57434b0c5311b242e4388cb1fdecd467e882dfb79
// input: apps/web/app/(main)/agent-kanban/page.tsx 407708aa64c2e3312a29b075597f5186a32517d3c250659b2a5c20e08839af12
// input: apps/web/app/(main)/agent-plan/page.tsx b9bfb43736fa7955ec0aef8ff68c5bf1122fd3eedbe520f3e5adac1361974473
// input: apps/web/app/(main)/agent-plan/progress/page.tsx 119a2bdcf6e07c73bc010b4bd0d305850d8f3e1c3b6de0835f98368ab6ca310a
// input: apps/web/app/(main)/agent-runtime/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/agent-timeline/page.tsx 69edec443174ac6c66da9665a75432e77baae55e0edc5bb898fb8daa774bc46f
// input: apps/web/app/(main)/agent-workbench/page.tsx 084cea893b36dc50dc28b20f7857bff915f794ca4f771a8e3c7468c7f755e548
// input: apps/web/app/(main)/agents/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/agents/categories/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/agents/categories/page.tsx f48ce7554335890146505acf0e8d416485e51d3f1b2258d60f14b1e716bcd774
// input: apps/web/app/(main)/agents/create/page.tsx 59011f308c8042b6056c5d01feb42d3fefd57a5046f69eb239c3a624018c1774
// input: apps/web/app/(main)/agents/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/agents/featured/page.tsx 6ac73bacf7b897d32e9d8fb03c7e271478f3760c8025d84e42350ae785ca0c2b
// input: apps/web/app/(main)/agents/my/page.tsx 710402c5bab4c5bd9c6e21d783b5f53d1240831f77e03f7ea9156e9b5edcac0e
// input: apps/web/app/(main)/agents/page.tsx 5dc6f48313167a0c909132092ba06c24f9153bf4e1b0e3f1701c9304a00d3209
// input: apps/web/app/(main)/agents/stats/page.tsx e66373860081b94b70dcdea83b1f13394a181f5000ef22265a50efa01593bfd3
// input: apps/web/app/(main)/agreement/[type]/page.tsx 29a3ab633da2d39704e3ffb8ed3108361bbc1dd3c79ee654c6619e23ca0bb01e
// input: apps/web/app/(main)/agreement/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/ai-career/page.tsx aaa4567af25774be29eb5344e2f69e639d640b1185ff8d3efe03c30642ed8afb
// input: apps/web/app/(main)/ai-generation/page.tsx 31300a6a58861312b20147157d4587232e851fc9a63c3954e468b2820e4bd4cc
// input: apps/web/app/(main)/ai-generation/video-tasks/page.tsx af483ba78f90aa0c6b130d84c8dde9c0a34c76bc48ae575f07c7080a6174fc2d
// input: apps/web/app/(main)/ai-news/page.tsx 7506bcb7bc5f73f7c0d51b3401b7d5b54ae7beb63cb20931a9fd54bf82f73b4d
// input: apps/web/app/(main)/ai-skills/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/ai-skills/page.tsx f55dd88d28e80238f8f8aec266bb0d2622c3400549f48988a69d61f591fa295c
// input: apps/web/app/(main)/ai-world/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/ai-world/create/page.tsx ef642fc48defac7777e8d1cf52f83c0e7265f0d82a0ab672c5e8aa95fb4c103f
// input: apps/web/app/(main)/ai-world/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/ai-world/favorites/page.tsx 61958ceb3abbae4641bc785729da82179efad94b9b3838d82ae2fa4af5101e54
// input: apps/web/app/(main)/ai-world/page.tsx 034ae4047af6f444b0ac0b46a9b3c9e70d4921494040a5b91a24ef720d149000
// input: apps/web/app/(main)/ai-world/share/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/all/page.tsx d55e82da6bdb8622389caa5f5c294301cc8e882795051f41c58b23149355280a
// input: apps/web/app/(main)/announcements/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/announcements/page.tsx 7ffb0243534e39873b1c63bfd524a9a78ac0a0ae52cf5df92b8f3fcbf9d4a28d
// input: apps/web/app/(main)/app-permissions/page.tsx 2c545a93b76c0a231440ba9d43ac6df057141d2d5a65d84d24fda2960df77915
// input: apps/web/app/(main)/app-square/authors/[userId]/page.tsx 72b0194f337be5c3c41fa5b40737bcb37273ab190a1deaec154bda3cd81d52e0
// input: apps/web/app/(main)/app-square/page.tsx 0c2325be63d9a84d1ba9b140c76f7945960b714b35dacb9db7235f475b9e54eb
// input: apps/web/app/(main)/apps/[appId]/[[...pagePath]]/page.tsx 51e6441077a94791443a15ce0ee99a55d93473eb09ba98b3863723e63709cc68
// input: apps/web/app/(main)/apps/[appId]/data/[collectionKey]/page.tsx 8da8c36e7c203f3f26b22c62ebaa55a0655cc13a84171a63400ded466c3ffc08
// input: apps/web/app/(main)/apps/[appId]/settings/page.tsx 2ea874370d8dfd3dd39488b7c12498176184a924d660e39ff6c2fa8aeb3a18d8
// input: apps/web/app/(main)/apps/page.tsx c0d87df9773b722e6bc6616cd418f79d79b28f50dd66d59d9caad0d67de6f8e7
// input: apps/web/app/(main)/articles/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/articles/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/articles/hot/page.tsx 362c34aee0b28ddcc166cedf27ee22d1e34ab2a1fed2ede9b26cbb0d146bfed6
// input: apps/web/app/(main)/articles/page.tsx 1a337270ada1b67a2445f2b4d2c3e053db75d4daf06962744f9b60616d77607d
// input: apps/web/app/(main)/artifacts/page.tsx 4c46e346d1244aef54ab5c90fbd97bb05af9ac9cf9854488b3656ba0d1460a39
// input: apps/web/app/(main)/asks/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/asks/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/asks/edit/page.tsx 469067a4b3b4f125cbf3f3e6b72f6ebb3a725820ff9c19ab3c9ecdc2598a3552
// input: apps/web/app/(main)/asks/page.tsx 49cb2a46c07601b41c56060e6e8f1666391b9cb72fa63abededa096d341d01e7
// input: apps/web/app/(main)/assets/page.tsx cce8f022543068373cd357fb4a4d0d41dfb162e841337783c6143827a421e7a7
// input: apps/web/app/(main)/automations/page.tsx d2abb1f3606d3f00b98240350aede05ea91f029dfba394f28540e63253a288bd
// input: apps/web/app/(main)/available-channels/page.tsx d0f2f3006c18ddbf8bf97b97786b224e4c3135e7f33d9642a33df88d92c92eae
// input: apps/web/app/(main)/blog/[slug]/page.tsx 007b5b726409b647f54565336c04a83314dfa875417ba3e6af5db27622ce60d7
// input: apps/web/app/(main)/blog/page.tsx 825bb9f63ed44580b9e8c99ea906d4a18e076cce74bafbc089bf1c26167dbe2f
// input: apps/web/app/(main)/business-card/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/business-card/favorites/page.tsx 168def5bf96d7b2df2cbf0724f8ff3b95740d7f0b0f1068e3ae0ac5f9a0562fe
// input: apps/web/app/(main)/business-card/page.tsx e114ae5888e9a520f8ad9b00ea50d158083bfe4220afc4fe59dc8eaf8cfe9805
// input: apps/web/app/(main)/business-card/share/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/business-license/page.tsx 4583eefb4fcfb70924e311044339a0019c135c1c6ad809ef41197c4390abae00
// input: apps/web/app/(main)/capability-apps/[id]/page.tsx a9b16b439a0d9227f3391b8c7929f6be4118d06f25a8930be5afaf8b58e5d841
// input: apps/web/app/(main)/capability-market/page.tsx 9e5d247587375c9ba8480f6324b75165958c53b965e6463b464a879f6a3573c3
// input: apps/web/app/(main)/carte/page.tsx 02ee452184df03eae7e5717e5ea8a64ad36ca17a6dde15b055ce282150673624
// input: apps/web/app/(main)/certificate/[id]/page.tsx 5dcc5b5105320a0545f6b5cee21fa59b7e585f99d35b43760a431322aff0dae0
// input: apps/web/app/(main)/certificate/download/page.tsx 384b1690d335cea8302c3265396fc48b064caf2b61fb1c95e4d7c55747951050
// input: apps/web/app/(main)/certificate/verify/page.tsx 3a76a90b9ea291c222719062f2de98362560918faa89652307bdfd6c153a67be
// input: apps/web/app/(main)/channel-status/page.tsx cd96a600eeba925827c9f73793fb4458e3585216ee01365efaf23e47378b5319
// input: apps/web/app/(main)/chat/favorites/page.tsx aef94db0f3d61cff04158290af1beeb3c20d53942b980566bee5d52aa4a45fb2
// input: apps/web/app/(main)/chat/history/page.tsx 3644d07b71ba79345c3ba369c03e49fb106292e654b5b150db51d728f65f5623
// input: apps/web/app/(main)/chat/page.tsx 0261263efff76a826432a84158595a7cab1ac807a7e902d0b16e075815e7999d
// input: apps/web/app/(main)/chat/settings/page.tsx 6b5542052410b5ebca0498ee106bd72c264fa443243cbacfd26334954e987211
// input: apps/web/app/(main)/chat/share/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/chat/templates/page.tsx b55bd7afb9bc9ef0c45311148ae0760e150c0261d649b013d0c7a6d46138d653
// input: apps/web/app/(main)/chat/workbench/page.tsx 9b48b2e08f11da8c24b76650cd9c26cf77eeeb2f73edaef46416571b950019b1
// input: apps/web/app/(main)/checkin/page.tsx b7c36ab39763be7b901aebd2ee6da53c80ba2cad8f172d46f1ecd0c39191915d
// input: apps/web/app/(main)/circles/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/circles/page.tsx f980ec0748d352acc3b396335c5a7cd102bfd95666ee47ba2263806b3640099a
// input: apps/web/app/(main)/circles/post/page.tsx 77f0904efa7ac0bf12abc54aa80044b8fb46a7a41b2cf1ca3f81d1615c9ade43
// input: apps/web/app/(main)/cloud-run/page.tsx e6f22a953aae6ac6ad39b9df8b7d24e1d631936757e87e9e2c63808212c108cd
// input: apps/web/app/(main)/comments/page.tsx 6deda75ef7da45b23c0ec9984ab8b7aae1295e2d45b9cb4990154c8232af5216
// input: apps/web/app/(main)/commission/plan/page.tsx c59bf6dc29a46279dda82991ad5835fc8a3dbf4849365693a2f429dc18659eec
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
// input: apps/web/app/(main)/compare/page.tsx 9119340b7826449db26cd64d3893968206ca9365852845903f22eedfac1f0083
// input: apps/web/app/(main)/computer-use/page.tsx 26e4e3b1f3818e4f256890f5855e802b6c5ffb2e3b452abe74ecf1a0193b3c4e
// input: apps/web/app/(main)/connectors/page.tsx dd7e031cbc4e258dbf377077f0125d2e5f7b8a62e072d1d3f8af26b2fbe90e2d
// input: apps/web/app/(main)/contact/page.tsx 654811cb1544d08ae8f4a3d9e599127573c40773c83221dbd037a29e4ffe361a
// input: apps/web/app/(main)/context/compression/page.tsx 6c139fc62a9b0ff93c40879df24f683575fdd61ea2eebd611ffe738258944542
// input: apps/web/app/(main)/context/mentions/page.tsx 4cac13e8eb3596a8ad6791f454fe378935316992aa795ed810ae2cce87180e1d
// input: apps/web/app/(main)/context/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/context/visualization/page.tsx 1f0076107c1951111712a5be382a64748d347ec34ea2fea8231d20d9ba618105
// input: apps/web/app/(main)/dashboard/page.tsx fc7e66ebfdeda9b86a67d36ce20642374bbd6c9c91663ee4bd048bc6b0eb3962
// input: apps/web/app/(main)/deep-research/page.tsx 6676a399f2a4e9311bc95b848360a2b435a27909a93f95899ace324cf918a345
// input: apps/web/app/(main)/design/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/developer/api-docs/page.tsx ba9f855ac2c8a90cec93e1ddb56ffe3174fca78bca040bc53866e056c82abe96
// input: apps/web/app/(main)/developer/billing/page.tsx d8d142582fb4591e1016209ca2ae2ae29a8d5c9f25128c587b1bda2512deb562
// input: apps/web/app/(main)/developer/capabilities/page.tsx 408bb101025192ac59d591272fed30fefe5ae11f401e1abf500ae39deb432039
// input: apps/web/app/(main)/developer/conversations/page.tsx feb0cf49402def305e7f1833e0f58a355e8a55423db931bac9d536cf8359595d
// input: apps/web/app/(main)/developer/enterprise/page.tsx 50bfd0f1f129062f2f24925efd1708a5a9598fc3e28d19086e847d1969c403be
// input: apps/web/app/(main)/developer/error-codes/page.tsx d9e553018d8c80277a9c78081d06fb82cb55f94dc86200919e5789bbf26131e8
// input: apps/web/app/(main)/developer/ide/page.tsx 42c29f8d9fd8d46fec00270e1d6fbc4a7b7d6343c38b32df070b640bcb9fbe1a
// input: apps/web/app/(main)/developer/limits/page.tsx 6366f232372f8e8f3ccd7ef36db7ab191d763643322073b3558cf9721df3ba4c
// input: apps/web/app/(main)/developer/logs/page.tsx caae0e9d00fa9d580313e07f318a95f5edb92c09a1bddee758c5c4f60822d639
// input: apps/web/app/(main)/developer/notifications/page.tsx ee69f3a3b744c248cbac82cc66af9e05c9e57444019c3d16fce4d8fabf03c8c0
// input: apps/web/app/(main)/developer/page.tsx f47c83d9984f4fc53b420df23799c705fb57b30bb004f42c02de6ef8eac6348b
// input: apps/web/app/(main)/developer/relay/benefits/page.tsx bb891682ce223ec7e2e961b9935a9e47acaf06129fc2afc8af98329553f0fe4d
// input: apps/web/app/(main)/developer/relay/keys/page.tsx b0147712591a63b372c549627fe9982d7db6aff5bf0176737a973e0017e92872
// input: apps/web/app/(main)/developer/relay/page.tsx 7ced547f8f0aef4be1cc67d22c6a1aa366b09f131f53bc93007d2d857314585e
// input: apps/web/app/(main)/developer/relay/subscriptions/page.tsx c2e26d195e7dc5c364e54b978903e2b7a2ef3881b90d3c80c476cf275eb9feb9
// input: apps/web/app/(main)/developer/relay/usage/page.tsx a3feba28b60c1e5f80ea4b6e58d752bb74a47eb06046967e10caee50d38b00dd
// input: apps/web/app/(main)/developer/sandbox/page.tsx 638b3c1b50a4d70dc0ef40c29c324437d2127476a4324a3c8c5dd5ec47fec43b
// input: apps/web/app/(main)/developer/settings/page.tsx 447940759eb93ab581c3c02f69bde6f44a21ac7036c8981443b842556092b85e
// input: apps/web/app/(main)/developer/subscription/page.tsx bff41237f5e29c4a2ffef62335866ad99686fab966f5d0fc4c518c77a6bd7680
// input: apps/web/app/(main)/developer/team/page.tsx 4285778e1b2f0bbc474fc83805e0070cf3507c19ebecf9ef6f0c15c5d2458d32
// input: apps/web/app/(main)/developer/versions/page.tsx 405010bb985f689f63ae48d6ef9fcc930470f6c5535a1e3c800deea27b0b3197
// input: apps/web/app/(main)/developer/webhooks/page.tsx 123acc3fd90ade753d6852507e7f9dd674c03d8e30129451a26da7d152aff953
// input: apps/web/app/(main)/developers/page.tsx 910d713d01c9003a601923727cbb3524fe7f344276d7b4f61615d4f921873cca
// input: apps/web/app/(main)/distribution/commission/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/distribution/company/page.tsx ebec3621ab7e3a67b1b7a35736b43765ee63bd0a53ae3ac91c2bb3aa9959ab46
// input: apps/web/app/(main)/distribution/orders/page.tsx ae9069da5224e8887c77808035897c8bdf433397ef05d655a31894fd742a91fd
// input: apps/web/app/(main)/distribution/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/distribution/referrer/page.tsx 727c6d3cc809cfa5c34f98358dca5c949dd7b93b74b15817328a3aeed136f810
// input: apps/web/app/(main)/distribution/team/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/distribution/team/page.tsx 47badeb417cbc1fd776e0719a130d60378f808e03020713dc8b5663862a3e9d5
// input: apps/web/app/(main)/distribution/token/page.tsx 6b12696475a261ff5972311d761b1e4dc240c45ce55bf6884c27d0c33b53617e
// input: apps/web/app/(main)/docs/[slug]/page.tsx d9e39fe33ef0fb967b1a6d248330be44f86ef1f4383ea8eeff3e6596d4f58284
// input: apps/web/app/(main)/docs/agent/page.tsx 6692a3ed0554488313cb28243dfb8faaf50e673ccb7ff15760fe34f84cc57f46
// input: apps/web/app/(main)/docs/api/page.tsx 6d0d259b149f854d3b6fb417ff0001d9a3f2fa1fdc200dfa8971ac5d8a1f5ea5
// input: apps/web/app/(main)/docs/manual/account/page.tsx 3ca86d90b1f5b87b1f92840c8ac7ddb9f62650e5ce9c706945a38f189b2d51bd
// input: apps/web/app/(main)/docs/manual/agent/page.tsx 5aec8faa0d2bce397ff1ec24ee28e5f2dfa2ea22c9760d45e80f5f7f66a655ab
// input: apps/web/app/(main)/docs/manual/ai-chat/page.tsx c3e7131bc66ea9023e0633c821aad7b90bad2206dae0fab5e6766aedb61a883a
// input: apps/web/app/(main)/docs/manual/billing/page.tsx aa23cb768f67ebe2ceda5f69a47c3787cced7e6a16e4f21c91e84960dc7fb854
// input: apps/web/app/(main)/docs/manual/developer-access/page.tsx 31c2d1436bbbf55bff31bcee99771fb6fc9bf1017e50835c3b98db839e315b9e
// input: apps/web/app/(main)/docs/manual/faq/page.tsx 487e9d6c7d59610d71d498f06e674adc6d609049cd7a5be031b0e8c6262758d3
// input: apps/web/app/(main)/docs/manual/getting-started/page.tsx 7078e38eb10a140951073633d7f87ac32688e3a3ab21cdde92fa6dd97b999ee4
// input: apps/web/app/(main)/docs/manual/knowledge-base/page.tsx 31842d7df987a17c41d4b2b25e2b6b9989dac5420fc01dc2438e8376c3e5c88e
// input: apps/web/app/(main)/docs/manual/page.tsx dd5342cc13dcd5657199b6b79a8c9be6f171350b6e3f1d28dbac911832fe161b
// input: apps/web/app/(main)/docs/mcp/page.tsx ddc1f45a9a5d7c48441fe5951528875b08a81524c203b7d7d235d42b3eddc098
// input: apps/web/app/(main)/docs/models/page.tsx 7da7a2740fcc6047d97f5e54a4a451b3e1186269f5691930b885ae17931420fa
// input: apps/web/app/(main)/docs/page.tsx 9ec7ca79ffca6b915da659612e35591cae92e003103590ebe096075c7dfcc087
// input: apps/web/app/(main)/docs/quickstart/page.tsx 2aabfb0d3bd4d6911b53345ffb4eba011ede08ffadac4f62bbeda533e79630a6
// input: apps/web/app/(main)/docs/rag/page.tsx 2c3ee6164b78cef281bf167127d8aa31d7d4755cee3ac53863a4efd377a37b62
// input: apps/web/app/(main)/docs/self-host/page.tsx 6fa3e70522b3c7c43efe28512683629e591fd1d66b7f1c15fa64cf23e5775b2a
// input: apps/web/app/(main)/docs/team/page.tsx 454b5e8d798412218e9cc07ac2be30a3ff96045346ecda10763537c116c3bf0e
// input: apps/web/app/(main)/docs/workflow/page.tsx 12db2420728413b59265f961063faca1f05087bdddd43abd0c412ff241368ffc
// input: apps/web/app/(main)/domains/admin/page.tsx 7b1bb44e3373c70a0af0ed6511b7a26006b7d1f1ccb48d91083de1b7143c9759
// input: apps/web/app/(main)/domains/ai/page.tsx 1a06ad7c1c2aa734cc2adf9cbe2196dcf8e52e766328ce76b55c53892e4c2cd8
// input: apps/web/app/(main)/domains/content/page.tsx efbd99c6dbfe8f278154cf6446fc3d3b4af0eb9c7b26696c9c11c6f4c4710764
// input: apps/web/app/(main)/domains/developer/page.tsx c54ac86de6f14e9de0fe87ae721bf66e8913e660b5a357d49c28e188a46b2cf8
// input: apps/web/app/(main)/domains/edu/page.tsx e4dc00e90db6bdf25e3e74da9faf47244436b02936e9499d8c63198f1e50c43f
// input: apps/web/app/(main)/domains/hr/page.tsx 618d852d8b5644646f613ad15672acf34712744216b1bf647997af39a3691def
// input: apps/web/app/(main)/domains/personal/page.tsx 329a5d2bbc5fa9b6ec73b84cb77f6c673bf0e5273e92264fbb2c8c4a1a0988fb
// input: apps/web/app/(main)/domains/trade/page.tsx 34a500c6e9adeb689a646f367955676970d6efc31d7b658ac1f6dbfb94e73239
// input: apps/web/app/(main)/download/[platform]/page.tsx b1d6b8f9c4978093cf439a739467168935c9687d253330cbb3909b023fdca19c
// input: apps/web/app/(main)/download/page.tsx fba1ee73dfa8d78e624f7127618d33f021d283c9c11728f1edaff8ebbf1aff03
// input: apps/web/app/(main)/drama/page.tsx 2e191b13210690364e88bb4528c4b349542eb75370a1d69252d333540af5973a
// input: apps/web/app/(main)/earnings/page.tsx 3afe531a174bff3fda4b0ffb81968c68f7a74a5331421dd92d04c3d40bc50ff3
// input: apps/web/app/(main)/ecosystem/connectors/[key]/page.tsx 649921ad90ae634ad73229afb80fd2e9f17130909500ab42f6e4478b3b8399d9
// input: apps/web/app/(main)/ecosystem/expert-packs/[slug]/page.tsx 098fab45a09bd2cf6ceecccf47cef0ed94dff9daa2efc87dc98ee3ec6ba51d7d
// input: apps/web/app/(main)/ecosystem/expert-packs/page.tsx b3874012bca5399c92bc75fb664ca004babb2448ab83f7853548e1aede67dec7
// input: apps/web/app/(main)/ecosystem/page.tsx 304843efa248b37a3b20428ca6babdca49ddb82aa8dbd38c81900ca92f28667b
// input: apps/web/app/(main)/edu-ai/aigc-tools/page.tsx ed8648222d3e553c17f8541e6dbdfa07e0c3b0e2e95189b0c4edca6563dcd5ff
// input: apps/web/app/(main)/edu-ai/certification/page.tsx 76c71634b61faf40e36beacbce81dcd5f4d772b61a705dd7dfea24b96d7b7e8e
// input: apps/web/app/(main)/edu-ai/courses/page.tsx a6f38aaf01e67b43fc4404d7c5be9d288fab70267d1f637ab412ae7097ec685f
// input: apps/web/app/(main)/edu-ai/map/page.tsx 407a7144fa37f6b68e0d10cf9486802cbc7c9db79625361fee839c61f7e20ccd
// input: apps/web/app/(main)/edu-ai/marking/page.tsx c55b14cb4753f210fd35c1f6e1c97ad6315322f4371e7f85ed03bd2e41b9c1e8
// input: apps/web/app/(main)/edu-ai/outbound/page.tsx 32f14931377f57b262ab4fbcc955001b1a2fefec7c51e75f85d031066b94d084
// input: apps/web/app/(main)/edu-ai/policy/page.tsx 7cc01da704fb2fe74db0ec946815dd4d506420e7770b9b549a33fd84dd17a15b
// input: apps/web/app/(main)/edu-ai/tbox/page.tsx a8955b5c792e08f07201eabdb5ba681ff612e9187e0b8b0bfac41ef10ae521ca
// input: apps/web/app/(main)/edu-ai/video-compose/page.tsx 61081d656e36d1c685a4c8ca8cac7d4ed12ec16457b96cdf3c455147f0cdfee4
// input: apps/web/app/(main)/edu-ai/voice/page.tsx 9f01a091ba59f166f982293c5335f9c2bf2de16685e2bd689bd06896f67a337f
// input: apps/web/app/(main)/edu/attendance/page.tsx 641d6e7944597cf19f12e1971656f477fff45be919c42edc21cc48ad553f9d6e
// input: apps/web/app/(main)/edu/courses/[id]/learn/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/edu/edu-management/attendance/page.tsx ee249673237ea43b362e64ac999eea54c1e170455eb5433939a3fc06835a38ad
// input: apps/web/app/(main)/edu/edu-management/enrollment/page.tsx 93b00ff189417b95c89344805245a6ed236959a3ad9f6f3c2264bbdc8a2a06d3
// input: apps/web/app/(main)/edu/edu-management/finance/page.tsx 37fa5f3828e18ded1b2dd8a3a1a129bbcd97ad15bee9f6f03170e7b16997fa5b
// input: apps/web/app/(main)/edu/edu-management/grades/page.tsx 995cbff800387b67319592f4b6ef107859ff49a08f1e944bf8092c45c8d557c7
// input: apps/web/app/(main)/edu/edu-management/grades/trend/[studentId]/page.tsx bc6a04718ae14638d59ed11026b720cb0706d9b6b1009a08362b9486c21ff94a
// input: apps/web/app/(main)/edu/edu-management/history/page.tsx 85a747cbb1fbb3a6c2e0b5ecbcca7e7fc926c701c97375e357c51c9291dd91fd
// input: apps/web/app/(main)/edu/edu-management/homework/page.tsx 8a544efa39c6f7c569f8ebba0a92c54a670ad7c29bb295ef6c88698a9a29dfba
// input: apps/web/app/(main)/edu/edu-management/meal/page.tsx 8a48f2e39842c3da47b534873178f5645e837d8cd42ffa3333f8cbcdbfff2ade
// input: apps/web/app/(main)/edu/edu-management/procurement/page.tsx 41e741db565702650780fbfbba34ee1b4e22e5fbe5cb12ad2971bb62137df4df
// input: apps/web/app/(main)/edu/edu-management/schedule/page.tsx d921cb679e60da35e3f22657a2d063f182d3d11a2b446fca1c1726ee59801acf
// input: apps/web/app/(main)/edu/edu-management/scheduling/page.tsx 5ee1d0f6e76fb0e6bd806814d02a02d914c30a18f754e2def172d3c39a856864
// input: apps/web/app/(main)/edu/edu-management/study-plan/page.tsx a694a3bcf917afe21dab9bf015fcc45374464695a31d9812080d144a00503899
// input: apps/web/app/(main)/edu/parent/bind/page.tsx 4bcf070cfb95cbc2e04a14980a0e10c2327dcaae5ba916bfe56dd67c339b03bb
// input: apps/web/app/(main)/edu/parent/children/[childId]/attendance/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/courses/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/grades/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/meals/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/study-plans/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/page.tsx e6564d8463064d05c9b5bbf9dd4b8935628bf67f4821056918bc8e1c32ddbb0f
// input: apps/web/app/(main)/edu/progress/page.tsx 9dd5b957df4d367417ed992c3a1e1e1f1a212a3b50c001632e8c612d940bca73
// input: apps/web/app/(main)/edu/qa/page.tsx 49e69cd184a9eb517f5b2b103178c5560ca0aedfa6ffc05625397b07e8ca427d
// input: apps/web/app/(main)/edu/schedule/page.tsx 071a5e204ed2de04959bb143f13d151b68b0f2a2b205e52ec77e33dd4d990c23
// input: apps/web/app/(main)/edu/shop/page.tsx 0c1087fca82ca18688442f6077a03f00c3e975ea1449117de32dd58dec4c2596
// input: apps/web/app/(main)/en/use-cases/ai-design/page.tsx ee9a755b291d34167d0c3ac7542ac4221c2d84de361c46a25c6aa4e31697f4ef
// input: apps/web/app/(main)/en/use-cases/ai-edu/page.tsx 23d77dccc8e1ae0bcaf3c7d451406263662a2fb2855ba83d433b2aef583f17f4
// input: apps/web/app/(main)/en/use-cases/ai-marketing/page.tsx 64e693d58440baa55993244092816a1832aafb487f1218c127abf392c32e4dd3
// input: apps/web/app/(main)/en/use-cases/ai-research/page.tsx d2ab98a2d227fe0aa422fd9efc8bb3c3427116e910ce3bbdbeb3c2fd0d9cfaa4
// input: apps/web/app/(main)/en/use-cases/ai-translation/page.tsx 80139172de71e9d3a2e4affdaf178ef360e84c91e58f6c8ef8a09d1acf77a870
// input: apps/web/app/(main)/enterprise/inquiry/page.tsx ef93e43aaa2f0690b23ff61610ffad21a45dd78e364fdc609f51c67c15f91dfd
// input: apps/web/app/(main)/enterprise/page.tsx 762e591ed44e934af31884795da51764bdc56f32ede16ecdeecda1d3a654bcaa
// input: apps/web/app/(main)/exam/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/exam/[id]/result/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/exam/page.tsx 8e3f0b10fd7e7763ff0f33282ae140cd93d9024b53a27126cf053e7062cbb0f5
// input: apps/web/app/(main)/exam/wrong-questions/page.tsx dfbbece2c628b01ea5ef35b09851603cdff41f28a9e65357258baaf1c3c9fa74
// input: apps/web/app/(main)/faq/page.tsx d0194c64b7ced40f5ad7462f7d5fd75cce8cdd309f0f4475ba89a32f334199ac
// input: apps/web/app/(main)/favorites/page.tsx 89260df7fe7597402306b9eeee75f01d93029350dbdfce21c0d34b3b3e2b90d3
// input: apps/web/app/(main)/feature-center/agents/page.tsx a4778b194280d8bce00733e48aa5b13c336662facaf3e7e28242955b30c82e80
// input: apps/web/app/(main)/feature-center/apis/page.tsx 24981d0c39572a31a930fea01a8efa5d256affc290e175c7e8de37b7bb83f207
// input: apps/web/app/(main)/feature-center/documents/page.tsx f8c9195c44e2fb5ad332959cc27e597d3703ac9630f9bc9f67733028d42806eb
// input: apps/web/app/(main)/feature-center/models/page.tsx 453118c7abff06fabdb7dd6f58da8cbdce2be2de038972a433ba50f377ee160a
// input: apps/web/app/(main)/feature-center/page.tsx c704242f29acbbcb2f0e16cc4e90dbac5ee7b0e59295821bcec0ec303f1f2608
// input: apps/web/app/(main)/feature-center/sdks/page.tsx 7cfc6cf16c90fdc2655b0857573fd76fa7291a964a8ede5f3c37163a738bc483
// input: apps/web/app/(main)/feedback/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/feedback/page.tsx b330fd1f7d410c058ec5d494d41984126fcf544cb1db8b1369e8cbb322613d07
// input: apps/web/app/(main)/figma-import/page.tsx 6c69faab2dfb0cf334b67ad13f4551d36e3b087f1e19dff4308279d7beb5271d
// input: apps/web/app/(main)/finance-ai/page.tsx 84738a4528d44fdb4b743111d769dcb6bbb6576ed22d57ca7c80c6b545531ff8
// input: apps/web/app/(main)/following/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/forge/page.tsx 45b64d636930926f271fa1a45c2c710fde7226f220714e7787440ec3e3242e7d
// input: apps/web/app/(main)/free-ai/page.tsx de2907f2cfaad64da303f1ecca412a2f86dfd7a5674192004a0c26490cc13ffa
// input: apps/web/app/(main)/fund-data/page.tsx 485381e0151314c3558c5736a1df2e5cebffaf0c49430469eecfa8f89b79bd21
// input: apps/web/app/(main)/groups/page.tsx e45c9487f368eb29b2cd6a078eb5df43c6d831a0b267a5df950f0c387d9f777f
// input: apps/web/app/(main)/help/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/help/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/hooks/page.tsx 941a8f9141ff61dbb9e06f386fdca2df8b05a4f57d16bd550605b5725bd1e48a
// input: apps/web/app/(main)/hr/my-attendance/page.tsx 61779eef6f45ecbd36411a5f852b13b1514901d08acc6321697f713f275b41ae
// input: apps/web/app/(main)/hr/my-expense/page.tsx a0f73c559c7434e5906f334459739ba875ee33837b5bd6480127df00d4277fa8
// input: apps/web/app/(main)/hr/my-leave/page.tsx a449e69f64d001ad629b3b63b49a5199252943404e6296f647ade5b20bc29698
// input: apps/web/app/(main)/hr/my-payroll/page.tsx 01c73ae340014ee32c308a0c9df134fbb2b9042293d38d19abf06ff8869e45e5
// input: apps/web/app/(main)/hr/my-perf/page.tsx ca4be0a842cbcf58647be60697025d95f0d72f89b45594190c3abc520c2be869
// input: apps/web/app/(main)/hr/my-training/page.tsx cb5ac1cb0ea3cd78e6b3bc16a0620e0f088ec9c6ce4b4c8a8c8b05a5031c5dca
// input: apps/web/app/(main)/image-gen/favorites/page.tsx 592bd6fc7001a064eb0773cd48375ae54516d6c671c0e1bf223bf0cce1530a7a
// input: apps/web/app/(main)/image-gen/gallery/page.tsx f517bf6702e017cf65aa08e3a7314b2e250ab506ef144dbb42147cb04fedb747
// input: apps/web/app/(main)/image-gen/history/page.tsx 430d4e8e398eb0f9bde7c8974001e2c18875e8118bbb784003039318a242dde3
// input: apps/web/app/(main)/image-gen/page.tsx 887777bc1a9eed34297fcf4e01b5573179865c278cb44cdc02e7f87344699cf3
// input: apps/web/app/(main)/image-gen/templates/page.tsx 60a106a9c8b8cea534901c46f0d970c7eb90416a70043ed5d05ef15ce6814dea
// input: apps/web/app/(main)/invitations/page.tsx 9d17050e9d17b5b434f374b3883234c1bf3be3f046d3afd749638ce89d151343
// input: apps/web/app/(main)/invoices/page.tsx 308d4d880f67fd68329aacc33fdfad1a34d6c37fc67b75b69dd9669ccf1a54be
// input: apps/web/app/(main)/ja/use-cases/ai-design/page.tsx 4fb48c644d7e7d0c4dd103d40668d2f53bb861fb0b0f0d4d3b7887021e360404
// input: apps/web/app/(main)/ja/use-cases/ai-edu/page.tsx ee8d60433e663b49db5c226cc4026bdb6cc52132d17739fe4573de38ec7c869c
// input: apps/web/app/(main)/ja/use-cases/ai-marketing/page.tsx 57868d43f15a31640812895de39d376c5f47c47a293fb81f697c58351e4844ea
// input: apps/web/app/(main)/ja/use-cases/ai-research/page.tsx 117f9cb1634af7929cfd01ef808c7efa324d662e3f17bf93a97b6f48f0d513fd
// input: apps/web/app/(main)/ja/use-cases/ai-translation/page.tsx f03c4e7e2782a2b8061ae7641bbb35477642d9987a45479966fa4c80f48008f3
// input: apps/web/app/(main)/knowledge-base/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-base/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-base/edit/page.tsx f88ede4d2a47b74b8dbbf5fd967db3608db93c46cbc62282030a4d0cba665ad4
// input: apps/web/app/(main)/knowledge-base/page.tsx 69b1d71f2a381bb977c65ab0091fbf0a63a3a9ffdb83bedf410d5106a9214329
// input: apps/web/app/(main)/knowledge-base/search/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/knowledge-cards/page.tsx 884b655a2eb985c37bf7938fccebf3eb59d75992904c701234b65b4922515183
// input: apps/web/app/(main)/knowledge-graph/page.tsx 7aa9095aec7f214ceb9e87fe9122f13ed53da36d72c553d1c6ddcd4b17dbbc96
// input: apps/web/app/(main)/knowledge-planet/page.tsx df1f6d679da4e2ac65b411774a327fc40dc9b38378e8e2fbd558f9dd5990c65d
// input: apps/web/app/(main)/knowledge-rag/[id]/chunks/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-rag/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-rag/manage/page.tsx cb45496383e4f476fdc5b8a3d5137efd1f8c182c0999fbad853faf27b5681fac
// input: apps/web/app/(main)/knowledge-rag/page.tsx 6a48d3102453746911e51e488d17e25f9b2cd336f54aea1abf8a528b05e348d4
// input: apps/web/app/(main)/ko/use-cases/ai-design/page.tsx ff4d046f9c151d2d28f550f14d3f4e093f8ad3f94dc43dc046f34189c2c0ad4c
// input: apps/web/app/(main)/ko/use-cases/ai-edu/page.tsx 0a30a5dba90d9e6531055ae08869962eb4a2cb544c8735a86f12d8ca1e04a74a
// input: apps/web/app/(main)/ko/use-cases/ai-marketing/page.tsx 01691947c725e705a3b0351e7b462c572102ce8eb4991aedd8fb8e2b4e4654a7
// input: apps/web/app/(main)/ko/use-cases/ai-research/page.tsx eb42800b8afd9440d2242aeaba31956cd543afca02260f1e837840fd43ef8794
// input: apps/web/app/(main)/ko/use-cases/ai-translation/page.tsx a82b54535577de04003533435641797db690aa6e0c1edf2be2aa1d6026c28a3e
// input: apps/web/app/(main)/learn/[id]/homework/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/[id]/rate/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/buyconfirm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/learn/page.tsx 812ee6ecae70ca4c21e96253d32773e35f1d613aa334d6dc5ff5572ab3519692
// input: apps/web/app/(main)/learn/payment/confirm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/learn/review/page.tsx d33b3d8d02295c3d8356d4903d499af27bd153d1c704655563915e7f709259be
// input: apps/web/app/(main)/learn/topic/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/topic/page.tsx 587c93faf1224728cc5d930606312b01cd6d889c1d28fb40ff9c40c99aa54ffd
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
// input: apps/web/app/(main)/master/approvals/page.tsx a6b528253e38766741e0e7f845b9c9222a865721c6ae422eb4ecd9d42158aba0
// input: apps/web/app/(main)/master/page.tsx 8efd9c2a543e50965bb9591907a75dbef11a2c6e1be070d897f4be0bc3b319f3
// input: apps/web/app/(main)/mcp-projects/page.tsx b1fe1e3eaa1bae52977cddcfc6a624ddb21cd2e0234c283bf05b7185df5e1451
// input: apps/web/app/(main)/mcp-store/page.tsx 9eef5040f103a881b79a3ef546bcc1418cd6e88d90f8a836ac9ecc0134d485a6
// input: apps/web/app/(main)/media-tasks/page.tsx 3ea65c1ce5bb24e137de0eef4201e296b913f215f9318456be376e53c889ca9d
// input: apps/web/app/(main)/member/addresses/page.tsx 9491feef5f9569e598854b20172b4ca2e301609c84bca6424b5bcf26dc507bf6
// input: apps/web/app/(main)/member/benefits/page.tsx 4a2c5b14c1462bb1571fac14544e45257c7930249a3f750333a9bf8fe4541b5d
// input: apps/web/app/(main)/member/coupons/page.tsx c8548ad09c4a275417c9c55425f4a6f5c789f73671c7cd15b0251a5842e99791
// input: apps/web/app/(main)/member/dashboard/page.tsx 83cfb939a95f0a6c739019f0d44d933945d87a64a541574a2cb5a568f57a7345
// input: apps/web/app/(main)/member/exam/record/page.tsx 1b2fbf4d695712d11fed88696c3e926b452f11e9a7a3ca08fb1feffa5c666872
// input: apps/web/app/(main)/member/exam/sign-up/page.tsx 5c56d4fee491857d5b49205144bd1c8073dda8d55fc475a789b9a51a7fad5da2
// input: apps/web/app/(main)/member/history/page.tsx ab2065350d5aaad0a661d4d8b26992b1d405b562125aa9d6d057b6953b84dcd3
// input: apps/web/app/(main)/members/page.tsx dd7ecafa52a4019314119737672cb22433af4d39ef93ffb8df5501f01d541e4c
// input: apps/web/app/(main)/memory/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/memory/new/page.tsx 4862f892df3a92dd0f376cad7fb5f01150e0fb93a0a4dd57641f5754e999d971
// input: apps/web/app/(main)/memory/page.tsx 4d0189af855ea53099bffe9701ccc695710c733e3a4aaf2e94fecaaa64a4a68d
// input: apps/web/app/(main)/memory/scope/[scope]/page.tsx d3cf5def475b03c0fd96f57fa00a6557e248e9439786c0875dad1c82b69d41fa
// input: apps/web/app/(main)/messages/[type]/page.tsx 749b9152f64d21ebf7c802ace8b671b09134fe44726fc2185d6e5825369c25e2
// input: apps/web/app/(main)/mobile-dashboard/page.tsx f842ccb24512e07fcec014c94c08af18d0eeb34b699579956b0202688479c55d
// input: apps/web/app/(main)/models-pricing/page.tsx 7bfedb93e3f97f73026fb23da0e4eac53fed9c6d1065c1bf2c70c5adcd7101d4
// input: apps/web/app/(main)/models/channels/page.tsx 594ff458d743e9332b9b904df359a6edae2ca93c0b9b46f57432bc11d1e2272f
// input: apps/web/app/(main)/models/contact/page.tsx e5cfc30a3283cfcf53b007c910b7148b209d9bdeab21f9d7c7daebe2cc794563
// input: apps/web/app/(main)/models/eval/page.tsx 3a71bdf8bfe4fffee1b17290a31990dde8e091506b0defa7a3915fcfc02d61bd
// input: apps/web/app/(main)/models/openclaw/page.tsx 98881cab106863d8edd6bc6f37910dd259541f520e6ec4e736c5e01b66c00d01
// input: apps/web/app/(main)/models/page.tsx 93b1f5f4d2aac5da5a5e7f5d501da81b14d2a57e6573939c489d2585301a44e2
// input: apps/web/app/(main)/models/prompts/page.tsx e2baeead24303f008469037045c78f80c6629e10dbb6c7e1fd8e2e4d94f61679
// input: apps/web/app/(main)/models/trajectory/page.tsx d7ca7d70df7cbf007ab9c124d9ea0f0428e0a3ae7a9f07b25267695293b493bd
// input: apps/web/app/(main)/models/usage/page.tsx 7edf789ca3ca95bb432778768d91f260675446a64f09d5ec5b6af694c6057ecb
// input: apps/web/app/(main)/news/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/news/category/[id]/page.tsx 9a4a74a52e0389d02f9c16d560907b2ba26abd2591906028fe504fbad9b58ccd
// input: apps/web/app/(main)/news/page.tsx dd5c43bc1af6af91f52295bdd04f7931b7693ee9275b3c5235959cbbe4b98664
// input: apps/web/app/(main)/newsletter/page.tsx cdba2b84b0d8d5fb0819ab75d90ff7f6483e66c9e333899f77dea5a129224d67
// input: apps/web/app/(main)/notifications/page.tsx 234af97b33a3e9076c7df611e78b9263abd68aeb0d7c1d1559b450cefbaf8c9f
// input: apps/web/app/(main)/oauth/authorize/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/oauth/my-authorized/page.tsx 1025628e21432359f39f55b1b89f1d0f3bc4e40bcec4f209d4158c3e8f9fe9cd
// input: apps/web/app/(main)/oauth/platform/page.tsx 33ea2ced69d8e1146b32861b18db4b734516f87ffb9f6058ba691a25b6cc8589
// input: apps/web/app/(main)/onboarding/page.tsx 78e5a44ba00f6c90485df30421a04c30297d7c9dfd420f5ad81713b3638aa325
// input: apps/web/app/(main)/openclaw/page.tsx 2c7b20e43f64209e364976a0a3428e5f9a620d444c1fc2c56022c416fcb2b701
// input: apps/web/app/(main)/orchestration/page.tsx c5e4c860f3a511ab623e66f3df0db91e616a26753a7ed5417172d3abe370e121
// input: apps/web/app/(main)/orders/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/orders/page.tsx 5312935e2bfd4757a1d9f4b45b5d0c08d91fbb3b304abec28eb61087c6cc3c1d
// input: apps/web/app/(main)/p/[artifactId]/page.tsx 021b94ee2d5632e61ce741feca948adad2f18ddad92122486943e1200b128471
// input: apps/web/app/(main)/personas/page.tsx a554f0ab05d7ae691fc2424001c712e8e4d12f70770c30a605d3f4ed048083a6
// input: apps/web/app/(main)/plan/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/plan/new/page.tsx a8eea54dffa6e164d7cea6e226a2b0d68a0e0d13f675c3d1d966a52615ea6ba3
// input: apps/web/app/(main)/plan/page.tsx 7feec7f7830ed5d19ee5b85edee78a535c6003bd455501db4ec1fec581044d98
// input: apps/web/app/(main)/playground/page.tsx 8d6d70f445a38e2e17b780a63a6cc354a3aed719a3222ee744a6c1c92f40dc4d
// input: apps/web/app/(main)/plaza/[id]/page.tsx c915778c9d6147d55911c436bb54269f1ca42cb4d2c9503b6795c7f36d72f283
// input: apps/web/app/(main)/plaza/new/page.tsx fe421778b9c3a46d20cee6b37209cb7161f8e7ce9bfe8f39222a66a640be3da6
// input: apps/web/app/(main)/plaza/page.tsx 4f6f9ad40fbd773fffeb99a5239f9182e79764eb6b1589bca05b414c3ef720f8
// input: apps/web/app/(main)/plugins/page.tsx 1de6ca031daffd2bfde425112f17ef3cc0825a20384eb608b8f6ed0e4e1b56f0
// input: apps/web/app/(main)/pricing/page.tsx 5e5dea890556bdabeda37bcb60beac95f87c99dd370b9e4cadf1be636f7d6755
// input: apps/web/app/(main)/products/page.tsx c2d683f44fe1bdd7ee3fefc13ffb2fc845fa65d3a6df6c647c478fd6dfbf522e
// input: apps/web/app/(main)/publish/account-pool/page.tsx bd4e9321d4c170d599e881ad86f72f36bc418a94a2fa43b9ac93ef81bf78fd2a
// input: apps/web/app/(main)/publish/accounts/page.tsx add8fe14c15a1b2eae2f3584f399702b5c1c9fee5b63d341d9e338b1ac169c45
// input: apps/web/app/(main)/publish/ai-draft/page.tsx e9646b87680ab142020d169614a73ae5f08928fafefb38eb8285008091f5b22a
// input: apps/web/app/(main)/publish/analytics/page.tsx caa3c4508815c6dfa8e180b8d229a683b48cd1687c4ec4e25ec46bf24ce55b95
// input: apps/web/app/(main)/publish/calendar/page.tsx 35b626d295fdf43adbe281947a7184315bcda94a00fb912e9e300e193d505f89
// input: apps/web/app/(main)/publish/history/page.tsx 7d36fc21bfc6430e02af255eb3131ba53d6a7d7b1d1fba94726b206cc5da3e50
// input: apps/web/app/(main)/publish/monitor/page.tsx d1d3f1d5a35b76a7f6439e88ddb0adb0a2d1c656568a9732063e98735919f323
// input: apps/web/app/(main)/publish/new/page.tsx 3e6b1f799a8f656eea349bbf7ba84147e4ed853ef0a48306916c3053dc25d33d
// input: apps/web/app/(main)/publish/workspace/page.tsx 3ba11a9bf52d4c8a2aa9a211f7e9d58e58789c7ab10858c776596bd439fb1e9d
// input: apps/web/app/(main)/purchase/page.tsx 9b9037ab03cbfdad16c70fbc52f51f7030a69d6b495c8eeb7b35eb5fe0765d5d
// input: apps/web/app/(main)/ranking/page.tsx 0c3dbe7c4c39c1a653242c038e74c219e766dd1354485e58d4a005ba792aafdb
// input: apps/web/app/(main)/rea-capabilities/page.tsx e34580cab1f3e5fb4cf832d14ae85be6fe0f409c555114077991c1f6f37d4e3e
// input: apps/web/app/(main)/recruitment/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/recruitment/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/refund/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/refund/page.tsx b67417fffc4076834032650a6aa627881cacbe878506727c1848acdc8f207be2
// input: apps/web/app/(main)/registry/page.tsx 862bb10e7cadddd6f0975860fc775240698597370f7963dc8897421a36e64dc4
// input: apps/web/app/(main)/remote-terminal/page.tsx ee8094697ac3ce3cad15d3eb5341396b30ad5ac71bd7b1018d016894307666c3
// input: apps/web/app/(main)/remote/page.tsx 27ac8ae28f998c317b682f39ea691cbe81bf2a8e952d4e2b8d957c1650c1b986
// input: apps/web/app/(main)/repo-wiki/page.tsx 93e99ad3d7a5c11369c0b6d5f58d6292cdcfda5852cbd6f770eb7ca23fb6a5c8
// input: apps/web/app/(main)/resources/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/resources/affiliates/page.tsx 328a1d143d0a5cfb197748ca15940ceac786a31ad6d511f0bac8caf1ba7cfd3e
// input: apps/web/app/(main)/resources/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/resources/page.tsx 4a1972d119150256c164736239ce60705a0769ad4ae329c155332ac78aa250e5
// input: apps/web/app/(main)/rules/page.tsx e8e317da7b0d071e47801e93643768ce86ada82117db965915294c3ce60bee41
// input: apps/web/app/(main)/s/[code]/[[...pagePath]]/page.tsx f2faa58dee17e642711bc6a249c8d6e7e8f6b5bd497ed8798a2b6cf71e39c0e7
// input: apps/web/app/(main)/sag2/page.tsx c0cbceb953439ebe9b84888ff9db1c62ee21c407daadc4e72bc57511ec47eff8
// input: apps/web/app/(main)/schedule/page.tsx 58376f00dc67aaa6e950e812baf15b04c028ad1087f3bcdcd4af13547dc96d80
// input: apps/web/app/(main)/search/history/page.tsx d3f2486fbd5f6a743dd03a4c5f2a784273c0f89d27a5f0206581d4f9f9158104
// input: apps/web/app/(main)/search/page.tsx f173dbc69162685bb4b99a2c6886d957a8a9e8d757439d76a00e80bbe50ee5a7
// input: apps/web/app/(main)/self-media/automation/page.tsx 195869b951033162bc3b21b409aee1476e59dfd3c0e6246a7bd6387eb84814ba
// input: apps/web/app/(main)/self-media/koubo/page.tsx f93f6c140ca72c5a214f4793b1cb41de1fec2ba63047bdb6f713f55954613ab2
// input: apps/web/app/(main)/self-media/wechat/page.tsx 19535fec285b3bd4d5d196fb3fb61e50cc688925969a70fa36276690dad06135
// input: apps/web/app/(main)/services/page.tsx b54ca5c46d6700ea0fd78c5cac5efde5d04098a2be51feba7d745667d6dc7c8b
// input: apps/web/app/(main)/settings/account-deletion/page.tsx 7c35de1929cf761241d8409559a4959973c28ef8f503c0650d327593c1dcc85c
// input: apps/web/app/(main)/settings/activity/page.tsx 91b938248a50c7f85bf375a5ce6688671d78d416b45ff5db1352f444c64ea63e
// input: apps/web/app/(main)/settings/agent-security/page.tsx fd62eba71341f5b319aac45955e6fb250f63554b3c6eca9667ec0322835de7e4
// input: apps/web/app/(main)/settings/api-keys/page.tsx a7dbc19c182b692c6afb78b272e168cb450c2233399d9683c5ad41765202f727
// input: apps/web/app/(main)/settings/appearance/page.tsx 6c436ac7bc8f0be7706b58ebbb4c75b9825dbfe34994fd5000c26557ff383e9e
// input: apps/web/app/(main)/settings/authorizations/page.tsx 40a134967e4d0edc1c3917d22904865955a054db79cf3b1cadff72fc1f5582ec
// input: apps/web/app/(main)/settings/billing/page.tsx f6866a7bf2bcd830ca79e62e7dab8bfccb51831b59ec0dfff69376893736249d
// input: apps/web/app/(main)/settings/connected-accounts/page.tsx b4e52eb15f650c5fc8f3911e37a8d41b12c0c31b1448239f7219b76a18d0f148
// input: apps/web/app/(main)/settings/data-export/page.tsx 2d81ffd69d0d9e0abf32113ed55524339013636c7d0f15b30d0ae7c960cd7d2a
// input: apps/web/app/(main)/settings/data-rights/page.tsx df08864bdfe3a972a607bc0af3bc9ce0beda3afbce3576f0c95b571865365a86
// input: apps/web/app/(main)/settings/devices/page.tsx aaf6b352b04eb355f54d90f24c3b3c967205951b01d9dacebd750bc12db4f853
// input: apps/web/app/(main)/settings/gateway/page.tsx 4eef35b03c2dbdef89ee8baff5d817d53877f8ba5b13218e177ea03a6fd1049e
// input: apps/web/app/(main)/settings/icp-record/page.tsx 6524629dc5a9d07d534922c7c447a7ad8e5f18f3fcb2540fe5a81bc69c287d4e
// input: apps/web/app/(main)/settings/import/page.tsx bc35c5aefc474b99eacbc1d9cd0be5012f62aafa340f28f237d1864caf9d507c
// input: apps/web/app/(main)/settings/llm/page.tsx 44e65d6154b30768301dc12175cdd7fd51825dba2744fc4a8035c7ad723db1f9
// input: apps/web/app/(main)/settings/login-security/page.tsx 2d1b18632deb745e561c7cc8aee178be817c950d9cbb884f6f3afcfd9d6e5f9e
// input: apps/web/app/(main)/settings/model-record/page.tsx 3b22aff08cb640bc071cc56645841d003d647d3a8a029956437557631007c23d
// input: apps/web/app/(main)/settings/notifications/page.tsx 56df7edcb8b8fe5754337053a8efef314bf47fb87432404aa64bc07f88855d09
// input: apps/web/app/(main)/settings/page.tsx 15b89415e6923d6f61e5069889f98d70b241b8af78e54942e2ef06eb9dbf9d86
// input: apps/web/app/(main)/settings/preferences/page.tsx abb7c8a985f0d10c5d44c13e32642dbbd7e0f82666417ba2016da3ada478afac
// input: apps/web/app/(main)/settings/privacy/page.tsx 811a7492e11c5befb0ad9dba32aa2b02a1dbe54bd417b952415bbb1afe1f1724
// input: apps/web/app/(main)/settings/security-log/page.tsx 870273b68b6396e87540bb193dd26f830bdade04309cfd477f206ee806f2f028
// input: apps/web/app/(main)/settings/tenant-apps/page.tsx 2dde532de519a3d8521ca36aa195921fc940d15db9617d8c45a1827dcac98779
// input: apps/web/app/(main)/share/[code]/page.tsx 167c448e4b4a8fc29be5687451d9507f01ee71ce9633cc34fae01875dea45992
// input: apps/web/app/(main)/skills/market/earnings/page.tsx 44c169f568beda1b079ba6f34cadce44d0fe5524c8355a76d28a8cc19b9b9dcd
// input: apps/web/app/(main)/skills/market/page.tsx 9ddd4ad33ef2182335bbac668a7388b80a47e16ea14729ca69c9fdefce5db58c
// input: apps/web/app/(main)/skills/market/purchases/page.tsx 744330a6a29d5b2018becf2b4620c13f35b79f404c12da43c31846f3d61a160f
// input: apps/web/app/(main)/spec/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/spec/generate/page.tsx 3a3bbaf8edbafa6e572f664fe9ec0e5e237e5a7feb241002cae38b25b218395b
// input: apps/web/app/(main)/spec/page.tsx 7c720a583a2df96ec16dee6a69f1183fdb99a19e809071eb94df2158418fd137
// input: apps/web/app/(main)/spec/templates/page.tsx f3282599480c275eb848bde5aacc8c3b7d51e7bf641c93bba11d4fcc0cc39e85
// input: apps/web/app/(main)/sponsor/page.tsx 68880f94f6ba6021dd6f4353d3fd40a8b20ed6a6fa2dd24738f63b42aa01a3cd
// input: apps/web/app/(main)/stock/page.tsx fd978b26b85e6203ed7856a40daa1af4b48a63544f5b511ca933f35e279a7418
// input: apps/web/app/(main)/student/certificates/page.tsx f696e58ff98d993012cd02aa2f36e90bc46d18ab0783c1d6ffdf1747cf00a913
// input: apps/web/app/(main)/student/my-articles/page.tsx 2bffc1487b634c4f29638db12b454c7c5f1c515a327e94a95202ab36111f7559
// input: apps/web/app/(main)/student/my-asks/page.tsx a0ff806e8facf735a7551d0c3915227ea6fe3467c23ee9f2787fe5313f303dcc
// input: apps/web/app/(main)/student/my-circles/page.tsx 94765703b3de2121d1a4d3ac35757c10e290e2f9e4b8bddc41475b390074ca62
// input: apps/web/app/(main)/student/my-lessons/page.tsx 1971e269cce5a57a7b74c2355c34fbe838a43e893f3430a3664685a0504e53f3
// input: apps/web/app/(main)/student/my-resources/page.tsx bf231e2390f94da00ee59649ed53da2196eb49f5950daa5b70e32dd4a58c9573
// input: apps/web/app/(main)/student/notes/page.tsx e91485a4dba7196a56e4c86fa34778b8857a851de04f5ff61d379d5cd4d88b5f
// input: apps/web/app/(main)/student/offline-records/page.tsx e96c919275c8f747f13c31a607d4ba096fa65beb4912b4c069f5e13d03073b14
// input: apps/web/app/(main)/student/page.tsx d69c4f3601e1fb27f4be17d551765138850aaec3351f91e77f6189a98bd0e266
// input: apps/web/app/(main)/student/papers/page.tsx 50e889d41256cca7775bbf6b7fd476d7ab5c3e72f1991e84c482e9397dd0f047
// input: apps/web/app/(main)/student/wrong-book/page.tsx 4cf8072fd6ad1e78f02e668b67fd991117d0ef00c498d59fce67a7386c572832
// input: apps/web/app/(main)/subagents/detail/page.tsx 984254f7629aa023a7c03c41296bd1170dd8a986e7d14635b8beb70d4b844a35
// input: apps/web/app/(main)/subagents/dispatch/page.tsx f859d64175f1993f9683305567ef22b0c316800ae18662b648e52a01131f4654
// input: apps/web/app/(main)/subagents/page.tsx 3f75c87641391879d36940a55eba0dcd754cbc2be55680648665cf9e54def7fa
// input: apps/web/app/(main)/subagents/topology/page.tsx 89be08bba1b6f0c0067a69e501d2cb13b85a549c3b3a5e262897ca7117457b36
// input: apps/web/app/(main)/subscriptions/page.tsx 3f9025e33cc27dae85d9ab934f480dcd3aae89efe70352f6eca71e9124d20150
// input: apps/web/app/(main)/super-agent/page.tsx 955e3211f3873a3aae3a536774641f58278bfdfa0b9c6f9e984441d60435dfca
// input: apps/web/app/(main)/support/page.tsx 277f8ca69451aa38b2a12236c8c5d5fd2fda267ff50576fb1db311d2713f7060
// input: apps/web/app/(main)/tags/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/tags/page.tsx 3bde9a4c74f9d2d5b7c47b12c663ace857f439ffcce3b9936f45fb9161548fc8
// input: apps/web/app/(main)/team-knowledge/page.tsx 4803178f5f5b7088709f655dfa92189fe99589aa987ca4371bf856eb3f86f4f2
// input: apps/web/app/(main)/team-memory/page.tsx a3a6955b033324ed4102d3161c21e3ddae020de4c406de9ce3e1aebfe52d30ac
// input: apps/web/app/(main)/teams/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/teams/page.tsx 0d1fbdc51ed499ddd2d8be9e4f87a64cda09103f09bccd90e648b5201f50fd72
// input: apps/web/app/(main)/tools/exchange-rates/page.tsx fe3dbcd3ebd6e7d05175f28e0a43e70eaa64ab7172ab8526aa44e1f71ed837e4
// input: apps/web/app/(main)/tools/page.tsx c9a87b7fe024a42b57acda6d9044bfb283ec8b37f32eeaed1e173cf7f5492df5
// input: apps/web/app/(main)/tools/pdf/merge/page.tsx b6500d7b3a52e57af16d1f55b40e670207fc4f5490052db1781618a4c28c468d
// input: apps/web/app/(main)/tools/pdf/page.tsx e82f5e57e3c59cf5f667dadd75eb4d7776b961632db48a4e4468a917418e728e
// input: apps/web/app/(main)/tools/pdf/split/page.tsx c1bbaafccf8490077bc59d61e1dd5c412c770aa423031ee4859c0895930c73f9
// input: apps/web/app/(main)/tools/pdf/watermark/page.tsx c10d6614591902b99f24a65203b740bfc0ec75ecf0f1016a6237a00d6aa8c87a
// input: apps/web/app/(main)/tools/voice-stt/page.tsx c450d9536247285ed531223762d2362466f2ca2e1900d44546cd59bcf9161d25
// input: apps/web/app/(main)/topics/page.tsx 6dc9842c339ba3393dc72df83584efff8fa5a3e081147c0a60411c4a15f9b3e4
// input: apps/web/app/(main)/traders/page.tsx 73de6537c3b9fbfb202acfca309aba2ac3984ab88f047bc2c478ee1b1d967917
// input: apps/web/app/(main)/use-cases/ai-design/page.tsx fe912e837200d0ba2f1e41d12521c2e1dad276a24c03f1d2401fa7e45398e956
// input: apps/web/app/(main)/use-cases/ai-edu/page.tsx 7ad24c3895ab178d2866c5a44777d365fb450c0f1d56a34556389a7305a498b9
// input: apps/web/app/(main)/use-cases/ai-marketing/page.tsx 61083d7275ffc0516e3c9264c2631301fc85cc0e9a2edfff43bf65b77f5642c8
// input: apps/web/app/(main)/use-cases/ai-research/page.tsx d63541852766fe3c2a1def9d0f6c023814f964772158b7f70d93b1bc3c2d5edb
// input: apps/web/app/(main)/use-cases/ai-translation/page.tsx a59472b7439ef39cf6a38aa96dc3713885a4bb318c74d8239c34a60cc4beb108
// input: apps/web/app/(main)/use-cases/code-assistant/page.tsx 82834d61525c2ea679c45b59ad43a3ba5fda0caf0b4c6257211a3738dcbf6f78
// input: apps/web/app/(main)/use-cases/content-generation/page.tsx ef17678ce1e00f8917a9527f0a2fdf61ef18d2cf9fb194c1c6684c91ec327242
// input: apps/web/app/(main)/use-cases/customer-support/page.tsx 51c63f50ce4e85e4ddd7970fcc733e90e6e386f57e6da63a4308a19013219036
// input: apps/web/app/(main)/use-cases/data-analysis/page.tsx 89454f29fca56040d9594f725132b7910e7b787e34fe1608b17c425ba0ec3314
// input: apps/web/app/(main)/use-cases/hr-recruiting/page.tsx abb714fa50c531b47d457afaf30872034cd46385d3d35575afaed210c6dda84d
// input: apps/web/app/(main)/use-cases/it-ops/page.tsx 5376ea07c749e6b4b78fe54b2ef7e64c24b1d46d39488c9865044f1c1698c331
// input: apps/web/app/(main)/use-cases/knowledge-base/page.tsx a3c2d27f0519b37331c0f0604281f085547c71e42d4e94f1e63dd7c073543707
// input: apps/web/app/(main)/use-cases/market-analysis/page.tsx 18d71e9ff385f989a0403ab457501f8b2315851434810b80acdfcd5a50fc4aa4
// input: apps/web/app/(main)/use-cases/page.tsx 528648e96aea3011fbc1c85a79078931f339832ca53b9701136800f89e48f22a
// input: apps/web/app/(main)/use-cases/product-analysis/page.tsx c72694a4e30e42daacbfb65c44f9e1fab689762463695080f9a3051714020d6b
// input: apps/web/app/(main)/use-cases/sales/page.tsx 1ae002c3d318b6343826e9a1569133c79cddf17677a44db052cb21d011248e53
// input: apps/web/app/(main)/user/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/user/profile/page.tsx dfd993cdae2dd441f49bdc18ed11004be054e1eef2c806b83ba5a7f1634314b0
// input: apps/web/app/(main)/user/qr-code/page.tsx 5bf42ea4d1501545a129c446d35139cf84e67f6363405e3f47796e9a17f22ae9
// input: apps/web/app/(main)/user/realname/page.tsx 9067e617f0f77b449287367f78a06a46f59551ec21ebd579be51f3ebe3cd60f4
// input: apps/web/app/(main)/user/sign-up/page.tsx 524d9239b1c452e1dc955a549959c16b584b8d27e9b5da6390d32040c5663bd9
// input: apps/web/app/(main)/user/subscription/page.tsx a7989ff0a39322d8eb07ccb279ed927384b2caaf5e60d5f76ed1b8e7c18f4747
// input: apps/web/app/(main)/vip/details/page.tsx 47d356812c1b9b7e655f24a4667a804575da06cf6b5a1c60153cf5f3a037c6e0
// input: apps/web/app/(main)/vip/enterprise/page.tsx d8e04eec6743a41171e6d399344ff120cfbb7f61c0c9244b64705aab47454408
// input: apps/web/app/(main)/vip/license/page.tsx 1833886c3723f477b6dadd5216a51aec67525b8812d20a2f41266bea53007e0d
// input: apps/web/app/(main)/vip/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/vip/referral/page.tsx 323898cb0c8a71c29031746be1bfdfd57d5fb13a85b497631642cacd889ef42c
// input: apps/web/app/(main)/vip/refund/page.tsx 8bdd954f0fc326fa35954865eb97a1de54d8c6efa4047bc4fb4fad2cbbe61bfd
// input: apps/web/app/(main)/voices/page.tsx c40d756a21b8140254bed32e72aafeec8a6e351319eb7147911e7c6c0d0bfc84
// input: apps/web/app/(main)/wallet/bank-cards/page.tsx ede89c3dd298f1ae5dc6e556e359c435331458c3aef52efe9982401f8bc8afbd
// input: apps/web/app/(main)/wallet/recharge/fail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/wallet/recharge/page.tsx 78bd09112f7458c60f8ba3ffea93cd7512ffa27991e701c4b7a5e1b0cb22722b
// input: apps/web/app/(main)/wallet/recharge/success/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/wallet/withdraw/page.tsx 87b07ddf67c77931c52870ddd02299d18739c61d153e119e956d463424c70d2c
// input: apps/web/app/(main)/wallet/withdraw/records/page.tsx a6d02b2679f2378ce7371cb3286a56ed373e0f609ecf7f146abc9fea779dd58c
// input: apps/web/app/(main)/web-tools/page.tsx aee31dfdf53083bb3ea9efd456b18a82835c1e76e459e09c41feaae4502b4f20
// input: apps/web/app/(main)/workflows/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workflows/instances/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workflows/page.tsx a9a2125cd9f588ddfe7994d3714e9d72563d3fe4d5d06de5cad8674546f3f549
// input: apps/web/app/(main)/workspace/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workspace/page.tsx 6c60f083f06c803d527c5a4d560500b0348305ac387b6ecb045295daa1d9700d
// input: apps/web/app/(main)/workspace/permissions/page.tsx 9a03de7ca2d09f7590bc786e1a763b500f4820b5b7f72f2df3bbedf1242a6c84
// input: apps/web/app/(main)/zh-TW/use-cases/ai-design/page.tsx b9f6145e08ffb2508ec59326f51178841aedd25444337fb929fed511d5b24cc4
// input: apps/web/app/(main)/zh-TW/use-cases/ai-edu/page.tsx fc71a828a9a03459ecbf9e1c345810822578464ba524ad6e5777860d423b8b93
// input: apps/web/app/(main)/zh-TW/use-cases/ai-marketing/page.tsx 10b871136782a1006b5e77963692fac719576b35d7b39723a50bef16501e8c3b
// input: apps/web/app/(main)/zh-TW/use-cases/ai-research/page.tsx 0d4ad81477e9279799647d77beaa86e672de86500b7cc1ee5f7442f92dd50cc1
// input: apps/web/app/(main)/zh-TW/use-cases/ai-translation/page.tsx 24c4d7ebd95ca0ce175013fff7538a1aa4cc0ea810574b571d4f36cb0d771243
// input: apps/web/app/(marketing)/page.tsx 74088d1161d184463680c0d55c4f4b61d623a4c80d4a6c3206cf11cf41da5d3d
// input: apps/web/app/browser-pip/page.tsx a698e3124224fcc0ef69cadd6004e91a50090b2ba44a55ed2db654a74810526a
// input: apps/web/app/en/agents/page.tsx ce4c5127a52ca6c7f6c69962513d6a8e2fd9a993d24284b145eb03c90bd8927a
// input: apps/web/app/en/docs/page.tsx b4aa3c2b1dc671ecd554d5dc6e2e9183d7e3725768b821bda91a97c1aa379ffb
// input: apps/web/app/en/models/page.tsx 4a652810a421368a1099e264c3c01d61663105ed8e686fb6d9ed1022eae07bc8
// input: apps/web/app/en/page.tsx 306cf1aa641071e039342e95715b68e47a4f867ec196dd984cd7af9419358564
// input: apps/web/app/en/pricing/page.tsx e535a0c8772dbf7cbe187f20971b864e55fda0ed296d6802f09d82c0d69bf9bd
// input: apps/web/app/forbidden/page.tsx 7e66da391b84e4d0d9f04663f7080dd7ac926b44bd5823780a5e3bd88d9d990f
// input: apps/web/app/gen-ui-audit-verify/page.tsx 23578c6aae8c3e37d2d647684a37dffa129e7275846fd5424ea050ff8e43e8b2
// input: apps/web/app/h5/share/[code]/page.tsx 167c448e4b4a8fc29be5687451d9507f01ee71ce9633cc34fae01875dea45992
// input: apps/web/app/login/page.tsx 3f64d0db525b883d412f8b20361a03067da26adac4823aeec328fd0ff74e89b5
// input: apps/web/app/m/master/page.tsx 4c77cb2788b43a4fb7bdf95674d9f94651071830aca7cfa1f2f0674c96bde450
// input: apps/web/app/sso/[provider]/page.tsx fd34930f90d675b52341e38b24b81dd11ee6927b07fba100795a7406f63b748a
// input: apps/web/app/sso/auth/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/sso/dingtalk/page.tsx 64f99922068bb205c61f970f25e60d57130099226a50b9e87cdda19264463459
// input: apps/web/app/sso/login/page.tsx 21481e01d3da5a4832d7862a1e6fef62bcedd41cfdee76c0da05580892053077
// input: apps/web/app/sso/mobile-auth/page.tsx f6c51a1ea23764b025e27b0dcd5af679feb42a42404a08dd4b0c905e2b2dcfc0
// input: apps/web/app/sso/redirect/page.tsx bdf4f937090bbd2036ff68e338493a2c33db74535aea56f609dede6afd68cec5
// input: apps/web/app/sso/register/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/sso/wecom/page.tsx 35efcf616fc264c76204fb3d155f464682cd239b37965652b930391e0e7144b6
// input: apps/web/app/status/page.tsx 4a0640b91b55cdce036d25bc117851a18a7f6f3b1ed45a9a484ad8d1d3030b6e
// skipped: excludedTopSegments(sso|h5|api)=9 pages; duplicatePaths(保留先扫描到的)=0
// generatedAt: 2026-12-17T07:51:11.635Z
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
  { path: '/admin/channel-quota', param: false, group: 'admin' },
  { path: '/admin/circles', param: false, group: 'admin' },
  { path: '/admin/circles/dynamics', param: false, group: 'admin' },
  { path: '/admin/comment-logs', param: false, group: 'admin' },
  { path: '/admin/comments', param: false, group: 'admin' },
  { path: '/admin/configs', param: false, group: 'admin' },
  { path: '/admin/contact', param: false, group: 'admin' },
  { path: '/admin/crew', param: false, group: 'admin' },
  { path: '/admin/crew/:id', param: true, group: 'admin' },
  { path: '/admin/customer-service', param: false, group: 'admin' },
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
  { path: '/admin/exam-marking', param: false, group: 'admin' },
  { path: '/admin/exchange-rates', param: false, group: 'admin' },
  { path: '/admin/feedbacks', param: false, group: 'admin' },
  { path: '/admin/fin-accounting', param: false, group: 'admin' },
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
  { path: '/admin/invoices/applications', param: false, group: 'admin' },
  { path: '/admin/invoices/titles', param: false, group: 'admin' },
  { path: '/admin/knowledge-rag', param: false, group: 'admin' },
  { path: '/admin/live', param: false, group: 'admin' },
  { path: '/admin/live/categories', param: false, group: 'admin' },
  { path: '/admin/live/lecturers', param: false, group: 'admin' },
  { path: '/admin/logs', param: false, group: 'admin' },
  { path: '/admin/lottery', param: false, group: 'admin' },
  { path: '/admin/member-groups', param: false, group: 'admin' },
  { path: '/admin/member/blacklist', param: false, group: 'admin' },
  { path: '/admin/member/companies', param: false, group: 'admin' },
  { path: '/admin/member/company-types', param: false, group: 'admin' },
  { path: '/admin/member/departments', param: false, group: 'admin' },
  { path: '/admin/member/logs', param: false, group: 'admin' },
  { path: '/admin/member/unaudited', param: false, group: 'admin' },
  { path: '/admin/members', param: false, group: 'admin' },
  { path: '/admin/members/levels', param: false, group: 'admin' },
  { path: '/admin/menu', param: false, group: 'admin' },
  { path: '/admin/menu-permission', param: false, group: 'admin' },
  { path: '/admin/message-overview', param: false, group: 'admin' },
  { path: '/admin/meta-learner', param: false, group: 'admin' },
  { path: '/admin/mobile-adapter', param: false, group: 'admin' },
  { path: '/admin/model-pricing', param: false, group: 'admin' },
  { path: '/admin/model-pricing-console', param: false, group: 'admin' },
  { path: '/admin/monetization', param: false, group: 'admin' },
  { path: '/admin/monitor/alerts', param: false, group: 'admin' },
  { path: '/admin/monitor/dashboard', param: false, group: 'admin' },
  { path: '/admin/monitor/funnel', param: false, group: 'admin' },
  { path: '/admin/monitor/panels', param: false, group: 'admin' },
  { path: '/admin/news', param: false, group: 'admin' },
  { path: '/admin/news/categories', param: false, group: 'admin' },
  { path: '/admin/notification-channels', param: false, group: 'admin' },
  { path: '/admin/notification-dispatch', param: false, group: 'admin' },
  { path: '/admin/notification-logs', param: false, group: 'admin' },
  { path: '/admin/notification-preferences', param: false, group: 'admin' },
  { path: '/admin/oauth-audit-dashboard', param: false, group: 'admin' },
  { path: '/admin/oauth/apps', param: false, group: 'admin' },
  { path: '/admin/oauth/audit', param: false, group: 'admin' },
  { path: '/admin/oauth/tokens', param: false, group: 'admin' },
  { path: '/admin/online-users', param: false, group: 'admin' },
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
  { path: '/admin/server-recovery', param: false, group: 'admin' },
  { path: '/admin/shop/funds', param: false, group: 'admin' },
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
  { path: '/admin/tax-session', param: false, group: 'admin' },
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
  { path: '/agent-canvas', param: false, group: 'agent-canvas' },
  { path: '/agent-kanban', param: false, group: 'agent-kanban' },
  { path: '/agent-plan', param: false, group: 'agent-plan' },
  { path: '/agent-plan/progress', param: false, group: 'agent-plan' },
  { path: '/agent-runtime', param: false, group: 'agent-runtime' },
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
  { path: '/ai-world/share/:id', param: true, group: 'ai-world' },
  { path: '/all', param: false, group: 'all' },
  { path: '/announcements', param: false, group: 'announcements' },
  { path: '/announcements/:id', param: true, group: 'announcements' },
  { path: '/app-permissions', param: false, group: 'app-permissions' },
  { path: '/app-square', param: false, group: 'app-square' },
  { path: '/app-square/authors/:userId', param: true, group: 'app-square' },
  { path: '/apple/callback', param: false, group: 'apple' },
  { path: '/apps', param: false, group: 'apps' },
  { path: '/apps/:appId/:[...pagePath]', param: true, group: 'apps' },
  { path: '/apps/:appId/data/:collectionKey', param: true, group: 'apps' },
  { path: '/apps/:appId/settings', param: true, group: 'apps' },
  { path: '/articles', param: false, group: 'articles' },
  { path: '/articles/:id', param: true, group: 'articles' },
  { path: '/articles/edit', param: false, group: 'articles' },
  { path: '/articles/hot', param: false, group: 'articles' },
  { path: '/artifacts', param: false, group: 'artifacts' },
  { path: '/asks', param: false, group: 'asks' },
  { path: '/asks/:id', param: true, group: 'asks' },
  { path: '/asks/edit', param: false, group: 'asks' },
  { path: '/asks/edit/:id', param: true, group: 'asks' },
  { path: '/assets', param: false, group: 'assets' },
  { path: '/automations', param: false, group: 'automations' },
  { path: '/available-channels', param: false, group: 'available-channels' },
  { path: '/blog', param: false, group: 'blog' },
  { path: '/blog/:slug', param: true, group: 'blog' },
  { path: '/browser-pip', param: false, group: 'browser-pip' },
  { path: '/business-card', param: false, group: 'business-card' },
  { path: '/business-card/edit', param: false, group: 'business-card' },
  { path: '/business-card/favorites', param: false, group: 'business-card' },
  { path: '/business-card/share/:id', param: true, group: 'business-card' },
  { path: '/business-license', param: false, group: 'business-license' },
  { path: '/callback', param: false, group: 'callback' },
  { path: '/capability-apps/:id', param: true, group: 'capability-apps' },
  { path: '/capability-market', param: false, group: 'capability-market' },
  { path: '/carte', param: false, group: 'carte' },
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
  { path: '/context/compression', param: false, group: 'context' },
  { path: '/context/mentions', param: false, group: 'context' },
  { path: '/context/visualization', param: false, group: 'context' },
  { path: '/dashboard', param: false, group: 'dashboard' },
  { path: '/deep-research', param: false, group: 'deep-research' },
  { path: '/design', param: false, group: 'design' },
  { path: '/developer', param: false, group: 'developer' },
  { path: '/developer/api-docs', param: false, group: 'developer' },
  { path: '/developer/billing', param: false, group: 'developer' },
  { path: '/developer/capabilities', param: false, group: 'developer' },
  { path: '/developer/conversations', param: false, group: 'developer' },
  { path: '/developer/enterprise', param: false, group: 'developer' },
  { path: '/developer/error-codes', param: false, group: 'developer' },
  { path: '/developer/ide', param: false, group: 'developer' },
  { path: '/developer/limits', param: false, group: 'developer' },
  { path: '/developer/logs', param: false, group: 'developer' },
  { path: '/developer/notifications', param: false, group: 'developer' },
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
  { path: '/earnings', param: false, group: 'earnings' },
  { path: '/ecosystem', param: false, group: 'ecosystem' },
  { path: '/ecosystem/connectors/:key', param: true, group: 'ecosystem' },
  { path: '/ecosystem/expert-packs', param: false, group: 'ecosystem' },
  { path: '/ecosystem/expert-packs/:slug', param: true, group: 'ecosystem' },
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
  { path: '/edu/attendance', param: false, group: 'edu' },
  { path: '/edu/courses/:id/learn', param: true, group: 'edu' },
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
  { path: '/master/approvals', param: false, group: 'master' },
  { path: '/mcp-projects', param: false, group: 'mcp-projects' },
  { path: '/mcp-store', param: false, group: 'mcp-store' },
  { path: '/media-tasks', param: false, group: 'media-tasks' },
  { path: '/member/addresses', param: false, group: 'member' },
  { path: '/member/benefits', param: false, group: 'member' },
  { path: '/member/coupons', param: false, group: 'member' },
  { path: '/member/dashboard', param: false, group: 'member' },
  { path: '/member/exam/record', param: false, group: 'member' },
  { path: '/member/exam/sign-up', param: false, group: 'member' },
  { path: '/member/history', param: false, group: 'member' },
  { path: '/members', param: false, group: 'members' },
  { path: '/memory', param: false, group: 'memory' },
  { path: '/memory/:id', param: true, group: 'memory' },
  { path: '/memory/new', param: false, group: 'memory' },
  { path: '/memory/scope/:scope', param: true, group: 'memory' },
  { path: '/messages/:type', param: true, group: 'messages' },
  { path: '/mobile-dashboard', param: false, group: 'mobile-dashboard' },
  { path: '/models', param: false, group: 'models' },
  { path: '/models-pricing', param: false, group: 'models-pricing' },
  { path: '/models/channels', param: false, group: 'models' },
  { path: '/models/contact', param: false, group: 'models' },
  { path: '/models/eval', param: false, group: 'models' },
  { path: '/models/openclaw', param: false, group: 'models' },
  { path: '/models/prompts', param: false, group: 'models' },
  { path: '/models/trajectory', param: false, group: 'models' },
  { path: '/models/usage', param: false, group: 'models' },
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
  { path: '/personas', param: false, group: 'personas' },
  { path: '/plan', param: false, group: 'plan' },
  { path: '/plan/:id', param: true, group: 'plan' },
  { path: '/plan/new', param: false, group: 'plan' },
  { path: '/playground', param: false, group: 'playground' },
  { path: '/plaza', param: false, group: 'plaza' },
  { path: '/plaza/:id', param: true, group: 'plaza' },
  { path: '/plaza/new', param: false, group: 'plaza' },
  { path: '/plugins', param: false, group: 'plugins' },
  { path: '/pricing', param: false, group: 'pricing' },
  { path: '/products', param: false, group: 'products' },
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
  { path: '/share/:code', param: true, group: 'share' },
  { path: '/skills/market', param: false, group: 'skills' },
  { path: '/skills/market/earnings', param: false, group: 'skills' },
  { path: '/skills/market/purchases', param: false, group: 'skills' },
  { path: '/spec', param: false, group: 'spec' },
  { path: '/spec/:id', param: true, group: 'spec' },
  { path: '/spec/generate', param: false, group: 'spec' },
  { path: '/spec/templates', param: false, group: 'spec' },
  { path: '/sponsor', param: false, group: 'sponsor' },
  { path: '/status', param: false, group: 'status' },
  { path: '/stock', param: false, group: 'stock' },
  { path: '/student', param: false, group: 'student' },
  { path: '/student/certificates', param: false, group: 'student' },
  { path: '/student/my-articles', param: false, group: 'student' },
  { path: '/student/my-asks', param: false, group: 'student' },
  { path: '/student/my-circles', param: false, group: 'student' },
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
  { path: '/team-knowledge', param: false, group: 'team-knowledge' },
  { path: '/team-memory', param: false, group: 'team-memory' },
  { path: '/teams', param: false, group: 'teams' },
  { path: '/teams/:id', param: true, group: 'teams' },
  { path: '/tools', param: false, group: 'tools' },
  { path: '/tools/exchange-rates', param: false, group: 'tools' },
  { path: '/tools/pdf', param: false, group: 'tools' },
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
  { path: '/user/:id', param: true, group: 'user' },
  { path: '/user/profile', param: false, group: 'user' },
  { path: '/user/qr-code', param: false, group: 'user' },
  { path: '/user/realname', param: false, group: 'user' },
  { path: '/user/sign-up', param: false, group: 'user' },
  { path: '/user/subscription', param: false, group: 'user' },
  { path: '/vip', param: false, group: 'vip' },
  { path: '/vip/details', param: false, group: 'vip' },
  { path: '/vip/enterprise', param: false, group: 'vip' },
  { path: '/vip/license', param: false, group: 'vip' },
  { path: '/vip/referral', param: false, group: 'vip' },
  { path: '/vip/refund', param: false, group: 'vip' },
  { path: '/voices', param: false, group: 'voices' },
  { path: '/wallet/bank-cards', param: false, group: 'wallet' },
  { path: '/wallet/recharge', param: false, group: 'wallet' },
  { path: '/wallet/recharge/fail', param: false, group: 'wallet' },
  { path: '/wallet/recharge/success', param: false, group: 'wallet' },
  { path: '/wallet/withdraw', param: false, group: 'wallet' },
  { path: '/wallet/withdraw/records', param: false, group: 'wallet' },
  { path: '/web-tools', param: false, group: 'web-tools' },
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

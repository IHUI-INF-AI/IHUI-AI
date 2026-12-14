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
// sourceCommit: f9597e6f8af3784b36252532d3ef424136267b86
// inputsSha256: 7c5427f7ad31ddcd4a032801703c540c03c35f3091a655be4200268471a769af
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
// input: apps/web/app/(main)/admin/about-us/page.tsx e2a19d77991d8f0b5b6ec872e8ee93caae7183d748c0d2aa9e9401d0471834b3
// input: apps/web/app/(main)/admin/advertise/page.tsx 9441858655e56f815c979141a0c7580cb3e156bb5e4144cac58850d732cb3004
// input: apps/web/app/(main)/admin/agent-rules/page.tsx 9f0f97c1c691d0cc40b48136e350fc4360bf42fe143308fc8522fc914a61d0d3
// input: apps/web/app/(main)/admin/agent-task/page.tsx 7430a3c7f6f7b2a983963fc81c09bf4ed525c52b31d4f24e1e60d0e378512053
// input: apps/web/app/(main)/admin/agents/categories/page.tsx f8cae2f295dae565b10a27fc2f4f2f31f07dd9e9f023414467340b14a1b1fea4
// input: apps/web/app/(main)/admin/agents/examine/page.tsx c3a580bf3226907dfd43c764aaff55797d93a2fd8bb1b9d3d084d0df6f78bd8e
// input: apps/web/app/(main)/admin/agents/page.tsx 5f7c24d2831de50015f5d0b427b50d66ec591fb848cc498bf6d68a2689b17959
// input: apps/web/app/(main)/admin/agents/settlement/page.tsx 3b34e54df796e7a223cf6cfcdc1722be9df38eed52d8c1f2f86253d6a0c6f1a4
// input: apps/web/app/(main)/admin/agreements/page.tsx 6f2b33fa7f02d6378fa085ca6fc9c5745184b1caa184c0a5b404fdb5c2e01696
// input: apps/web/app/(main)/admin/ai-cost/page.tsx 6051ac86262141913ff9c2641cc74020c850a24e54279b8d1aa8a9c6b144726a
// input: apps/web/app/(main)/admin/ai-feed/page.tsx 803ed26b8fe2f1072fc2521dffb2aafeeb5adeda904b61e7041800b62520cd3e
// input: apps/web/app/(main)/admin/ai-gc/page.tsx 0c6aa339e14ac66db0744dc797e83bbbd0f7b31f024e33cd22f2daa8d59ef0e8
// input: apps/web/app/(main)/admin/ai-metrics/page.tsx 2cf55105531f87908a798128e98a4bdee405c3f2c722faa55aff21447b52b4f0
// input: apps/web/app/(main)/admin/ai-models/page.tsx 6e0c3f7de875797eebe7f1023251f454a4fd9d806e16d4c9119910e1354989f1
// input: apps/web/app/(main)/admin/ai-pricing/page.tsx 67fc0b77870e784193e397ee68015263321bdeea4347582e045ab5ee75b8eb96
// input: apps/web/app/(main)/admin/ai-skills/page.tsx f7ecefd78d6ced58516553afe7995db1a76223756e45934c7162dae96ce8a79c
// input: apps/web/app/(main)/admin/ai-world/sites/page.tsx ab439e306746bfada22b4a079c5fef56b318ed00b6e6c3ed1270b1ec2cbcd788
// input: apps/web/app/(main)/admin/announcements/page.tsx 32dab6ec13d951b763e3b41fddfb10b1c37ba32e3fe498482c3cd61b1448470f
// input: apps/web/app/(main)/admin/api-debug/page.tsx 7e51b82736bc3370cbef185ffdb85b73ad55fa2306c1bd6c9b754ac920bb4a23
// input: apps/web/app/(main)/admin/api-groups/page.tsx fa81bace89b6475e48d7295e2f65cb7648f505e6ee7449f5157dd8de8a5c265e
// input: apps/web/app/(main)/admin/api-logs/page.tsx 5d1401a8c5a35233f396965956c8f4f7227ea67dfd1d331107ed2a83dbc255af
// input: apps/web/app/(main)/admin/api-platform/apps/page.tsx 9f73c43dedc59b957081224eb2487176e9cf91f7bd7e1dd1348a504744895f6b
// input: apps/web/app/(main)/admin/api-platform/billing/page.tsx 5ee7556a7b2ed4d8cb9101a1b91ae570662630272a182a0c371d13f371806ee8
// input: apps/web/app/(main)/admin/api-platform/packages/page.tsx 9044d6e0c04777622fd0d7210cfdf263d465dd3eb709e8304291ccf2d1079bec
// input: apps/web/app/(main)/admin/api-platform/usage/page.tsx 88ea88dfbcd3af4ce2c8ecdd20d362a6bea667c94c9f27c7ed3f71bcab0d63aa
// input: apps/web/app/(main)/admin/api-usage/page.tsx a64874a863d03b831c13ab32ed44057191c185e83dad842aabba19d8b87633d3
// input: apps/web/app/(main)/admin/articles/page.tsx e1493aba1f2bc841eea5d3b355ae69dcf41b8a00ba000091670e1100f7468842
// input: apps/web/app/(main)/admin/asks/page.tsx 808b7c0ef1c34f7a2067fd5d1e91622617e3136ef2c9e22c05a92e4134a5a600
// input: apps/web/app/(main)/admin/auth-accounts/page.tsx 0d886106ab1f626e2811852424aaaeda7605e4f0c2373573f550dbdd4e2c1da7
// input: apps/web/app/(main)/admin/auth-dept/page.tsx c9048ded53514cec2b0424c48f9cef77ef7ada1c768d7de643879d0008ae45ef
// input: apps/web/app/(main)/admin/auth-find-info/page.tsx 037cc22d33d524caa36e59a2526cea1cefbf86cc9d70887a953aac72a86294d6
// input: apps/web/app/(main)/admin/auth-role/page.tsx 55a0226fc98316355db9fc2b482aa8d70a1649527c3dc71fa2d629159bb84013
// input: apps/web/app/(main)/admin/auth-user-vip/page.tsx f79058c9836f96843becb96fcbeb994e10439fc0046048e749c56c43c551a6e1
// input: apps/web/app/(main)/admin/auth-veri-codes/page.tsx e2da4a36469f81eb6ad949cc9f0cf980f61ab6e60bd31a13ff39298a3d69381d
// input: apps/web/app/(main)/admin/backend-health/page.tsx 27d4e014cf9a4f09bbaba6cded3cae38dd23dae2d2e764c3a5821fd1c4181676
// input: apps/web/app/(main)/admin/backup-jobs/page.tsx e912ac1a770adb3fc3446a484bc91a89448bda78a31987f261d0711687f123e2
// input: apps/web/app/(main)/admin/behavior-analytics/page.tsx 4208e42479a8c168efa219e516553b2841cd7f4d5adfc1586a68a9a4584e17bd
// input: apps/web/app/(main)/admin/behavior/page.tsx 5c089e646f66a1e19d45dd0c35089e4e3244ae5e9c131b2b135be34df7b0472b
// input: apps/web/app/(main)/admin/bi-dashboard/page.tsx f450127d203bec05ac3d6087294b17397fa7e4d048e457100052be9f800f304a
// input: apps/web/app/(main)/admin/carousel/page.tsx 6bd992ff8533550a2ea76306b06b68441949bde164b87b74e254a6b71546c9a0
// input: apps/web/app/(main)/admin/channel-quota/page.tsx 31dc2c4f96c6836fd3f5160910ae21b5e1f203076a7c2696b6779902d3c9c775
// input: apps/web/app/(main)/admin/circles/dynamics/page.tsx f69ee4f3c0dc1e760602e6376d61d838bf1c202db1047d88ff15c68819a8bf41
// input: apps/web/app/(main)/admin/circles/page.tsx c9e49d6abbb66fddfc2ae98060221497d171cc4be6adc7c9a9b649af92186ba0
// input: apps/web/app/(main)/admin/comment-logs/page.tsx 41681340d2b5d51fa229e08cc344fde68885f95ec7c0f6ea915b6e2516aa7383
// input: apps/web/app/(main)/admin/comments/page.tsx 092ae3f9b906062ea88c580e784490f19490d913aabf43aa0638c36562aa2417
// input: apps/web/app/(main)/admin/configs/page.tsx c7d25e9dc2446070a3d8fddfd6d39002df7d4dc741743c38100a5846babcd7d3
// input: apps/web/app/(main)/admin/contact/page.tsx f7f6f7ac07c06e07614432aa1ebf6d4c1bca1cc755c36a1e11d194734553b998
// input: apps/web/app/(main)/admin/crew/[id]/page.tsx 4f59dac8a3a1c8070195e179f88ee57dc1024c88d59d0fec3e7107d0b4d0dd36
// input: apps/web/app/(main)/admin/crew/page.tsx 304c700cf397601ad4e2dfe6dc7f55ca420c3f19a3cc37360541cd20e1953607
// input: apps/web/app/(main)/admin/customer-service/page.tsx 039121a4cf216f7d9965cb2b0216e895cc4073c6fc57ca2a43c212a492fe3cbc
// input: apps/web/app/(main)/admin/database-optimization/page.tsx 7aa3a799e21eb2a5b51f52a184a87d909192a6733fd74a8349e7010b96914a07
// input: apps/web/app/(main)/admin/demand-audit/[id]/page.tsx 4f59dac8a3a1c8070195e179f88ee57dc1024c88d59d0fec3e7107d0b4d0dd36
// input: apps/web/app/(main)/admin/demand-audit/page.tsx 76b43f169972a9b4ec4c7bf3554158b3f49093de959a8304fc870e51cfb481b7
// input: apps/web/app/(main)/admin/demand-square/[id]/page.tsx ade95bf1226705ef57f39c988c1ee165c8cee074436ea543a8d10903044a5514
// input: apps/web/app/(main)/admin/demand-square/page.tsx 4822c5d4a26ae1aee236887ecf44dfb49086b616a1b8901d5372df9b485eb71b
// input: apps/web/app/(main)/admin/deploy-diagnosis/page.tsx e863d39e8ceab4dcadc4d8de55226547827159bc6ba3ea54da7f53927e90ae23
// input: apps/web/app/(main)/admin/developer-link/page.tsx d36ad8ce204b5e3ea74735da786b500b1d158a1fb0e397a743244cdef8b04ab2
// input: apps/web/app/(main)/admin/developer/page.tsx 4816fbd9df306dfba921c6163473a413f470039f0207bb4eb2b9e5f59457ce49
// input: apps/web/app/(main)/admin/dict/page.tsx 9ed4e4f9c2d14e402c1f682d71e03e81f0faa8aa30139c9bb14c4985a0a68408
// input: apps/web/app/(main)/admin/distribution/orders/page.tsx d0795e27036f7bf0b39e0144ccf1a08af60f25b2998e358ee2bec19104964085
// input: apps/web/app/(main)/admin/distribution/page.tsx d2e9f29c91e50f90f8e6fcfc375b1f82f084b2d9956050bec392d32a9849ea25
// input: apps/web/app/(main)/admin/distribution/rules/page.tsx 0ace157a4722d421ea883392c4dacaf69984a85a2232baca210d3456682f2147
// input: apps/web/app/(main)/admin/distribution/settlements/page.tsx bc1bed84e4589fe3740d08b7835bf39b692477b40abf2334af135c8421e24451
// input: apps/web/app/(main)/admin/distribution/withdrawals/page.tsx ded3dd0079b5ca020ee71492cf4f1c2747ee66f9e7b2439f42d3bd6f6c7e2a76
// input: apps/web/app/(main)/admin/docs/page.tsx 20246247be29d577ae79a18f8ba39f8b94ccfa645121d605969fc0ed0c355cc3
// input: apps/web/app/(main)/admin/downloads/page.tsx a5c7e2abdf42821865671f0b5457c45f724c85368f84a51c3c61073811ff9afd
// input: apps/web/app/(main)/admin/edu-settings/page.tsx 9c47a96a9d4ef190ad010c66c58b47ee7f4539dea2030474704dffac8c9f4dd9
// input: apps/web/app/(main)/admin/edu/answer/card/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/answer/online/page.tsx d4770b9dcc3d90bc0e4b0fd8cc599f597a765b4abd579f315b462f64efaff015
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
// input: apps/web/app/(main)/admin/edu/exam/papers-manual/page.tsx cfb6921f13b164a8ca16b48813ed4902152812126b03ea82ed78d95fc0edc997
// input: apps/web/app/(main)/admin/edu/exam/papers-random/page.tsx 64189d39daafb56fb5923fd0c68495ac2587b75c6879ba7b7efdfbafa232f557
// input: apps/web/app/(main)/admin/edu/exam/papers-template/page.tsx 6b0f938a278b5f247dfcd6da27de746cf1e4e70c148c6840d896fb4f63f6c23e
// input: apps/web/app/(main)/admin/edu/exam/questions/[type]/page.tsx c5c8fa3d65e42ebb2952ae0b71ed59094fddb8a0c1210b97265dd7022896c787
// input: apps/web/app/(main)/admin/edu/exam/questions/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/exam/ranking/page.tsx c4d8736e9b58f41609ecc02106db81433497ab25346debdd611c90e2e8dc130c
// input: apps/web/app/(main)/admin/edu/exam/records/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/finance/invoices/page.tsx c9ad3cc16630bdac425667149e06b5d1510f4d68fdc0440c89eb241eb8f3bcdc
// input: apps/web/app/(main)/admin/edu/finance/page.tsx a14fe75401cb2a2c96d8a24a0cc497b4e632c1dac55f1f081d8b956e566c47ef
// input: apps/web/app/(main)/admin/edu/finance/statistics/page.tsx 0e2c8a343e73342a73a6fa64c7cafac1353ae4bafe52db5e9eae7d3d52829292
// input: apps/web/app/(main)/admin/edu/learn/community/page.tsx 1e63c2a67f5f7cc46adbb36e7520f9071d4f96d3dd86772abc5ddd6111b20494
// input: apps/web/app/(main)/admin/edu/learn/homework/page.tsx 1659956f4f318c13daf7ff61fc61d3d02736c384d56c4ef182cac3acc3a3816a
// input: apps/web/app/(main)/admin/edu/learn/live/page.tsx 62d6bc74c8243c792920eefa396d59250b616008aac940ec9b95645d55fbec2c
// input: apps/web/app/(main)/admin/edu/learn/maps/page.tsx cdcd577b7af30c86b90a0d2ead1f5870487091ececbd28aa221ec41e10480c8e
// input: apps/web/app/(main)/admin/edu/learn/materials/page.tsx 2c863949333a1fbdd4da8c24750e15dc2addeedb23c4433709168e9157f095a6
// input: apps/web/app/(main)/admin/edu/learn/page.tsx 0c413d69eac99e0925103b45c7ca79b50c9adc9bf1b897bf33764c3a89e8fb71
// input: apps/web/app/(main)/admin/edu/learn/plan/page.tsx 261bdd3045dfab4669998af4ef6d0fac815d6f907c97a791034816c9ee10563e
// input: apps/web/app/(main)/admin/edu/learn/recorded/page.tsx f96e193217b74e6107b0d9e4de1872bb4b0a661690808a0657bbce3068786762
// input: apps/web/app/(main)/admin/edu/learn/records/page.tsx 917e776ad67b3365864dd25764ee29bca676eb0c76825ce1ebf8dfe8f8a1c684
// input: apps/web/app/(main)/admin/edu/learn/remind/page.tsx 05a87cc39ba833e84942d135716e88c34bf032560df2efadb469eb061bd69ac5
// input: apps/web/app/(main)/admin/edu/learn/signup-batch/page.tsx aab41c5ed6d4b1e713f37ea98cd33cf1c27bad5fde9046af3c49e63ad53f3ddd
// input: apps/web/app/(main)/admin/edu/learn/signup-batchlesson/page.tsx d999be1bc17af57695ed0c00b3e41fe67b0a430846752438b0df82379c72d350
// input: apps/web/app/(main)/admin/edu/learn/topics/page.tsx 6d230468501ede4be33d760f816e93117cec126554875a113dabb54aedfbda35
// input: apps/web/app/(main)/admin/edu/organization/page.tsx 0bcd8083a5572d5daa85e2423138cf592e7e735ce50c4f53298f08e557022509
// input: apps/web/app/(main)/admin/edu/page.tsx 2290b7d68996c10848688d6912b59897cc372f3c19828563287736b379dc4a9e
// input: apps/web/app/(main)/admin/edu/platform/page.tsx 16c6d23908205e7c996d6f5aa193c486d81caf4a76f2edaf1679b174d5882968
// input: apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx 42113b9693d3e5c79b3fc4cfd9da70405181ed601468acc13dce7864f716c4ca
// input: apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx 3889d81115ddd4a37dfdea75efb97a85f82818c68947eabcdf1ffd1f3114cffb
// input: apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx 4e81135798f0ec12d299577aeae38ca82049253b651b5631e3aaba44284b6f10
// input: apps/web/app/(main)/admin/edu/reports/signup/page.tsx 293e8d44af69d81e6ac76ed9e3c02105e76b8035f2bbcf027c44700d157b5734
// input: apps/web/app/(main)/admin/edu/student/detail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/student/levels/page.tsx 8d825db45df7758a97b40ad03c119db692ca6b7e15dfd8143e799f3e8a334926
// input: apps/web/app/(main)/admin/edu/student/page.tsx 4e1cef2fd65c5afc6161ab420fd2da883bc7454915236976d9fff59b1277624a
// input: apps/web/app/(main)/admin/edu/teacher/detail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/teacher/page.tsx 83e0321a7bacb7aca375fa7593372f41ec02d27f4be192e89382b582aa57cd8b
// input: apps/web/app/(main)/admin/edu/teacher/review/page.tsx 5b0329b7cdb8c09ae9e2a70869974ae7ff9925ff5d3d44331ed9cbfc7515a09f
// input: apps/web/app/(main)/admin/edu/user-platform/page.tsx 8816a0051709bc6db945df75a808271c3cf1559fcc580abef294580f6ab1a46c
// input: apps/web/app/(main)/admin/edu/zhs-identity/page.tsx ab66d5c2f61eba3708c893607ed2178657d44563838ddc69e64f65bf9d48eed3
// input: apps/web/app/(main)/admin/error-dashboard/page.tsx 57ecbb91a81ca31b37e9e43d7b55e7850927a55eaa89b176a54452faf138f27c
// input: apps/web/app/(main)/admin/event-bus-monitor/page.tsx 458ac81fb44a1d294ff7d482aceb579116391114a6ef0f502af193f97983b7fa
// input: apps/web/app/(main)/admin/events/page.tsx 2742f0c93b29213e9c43ac795cd9d01458ebebbcfdc3aeb37589fb38f6d90527
// input: apps/web/app/(main)/admin/exam-marking/page.tsx c82b4bc740dea8ba7063241e3304d928d6ada7bdc38ecdd5cd7068b52feb5098
// input: apps/web/app/(main)/admin/exchange-rates/page.tsx ac8762c0ba4a408406d6f8b9544fbed4e1da1555e1d6069c417ac1e9f56afd12
// input: apps/web/app/(main)/admin/feedbacks/page.tsx d3ef5193c4ab78df841a2f637669715294fcbf734561b76d367fa68b178ed91f
// input: apps/web/app/(main)/admin/fin-accounting/page.tsx c2e8bd576d0658fc2163c6a8b6e5ffa7ec8ead72f8613aabf05baa65a4bcb9a3
// input: apps/web/app/(main)/admin/gen-apps/reports/page.tsx 2b8979c96ad6afca1e94d908885bac48a63720519d6db412b68fd8a29b5c5a83
// input: apps/web/app/(main)/admin/gen-ui/ai/page.tsx 6a22fe3cbd4327f3636ff73fca21aee96af7501556b0669e3bfdf6d34dac60cb
// input: apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx c1a117e4d73d791d743b50f39aade23dcb326b3ed418a150007f72d2bca18948
// input: apps/web/app/(main)/admin/gen-ui/drift/page.tsx 0c309f42b85088ce0d6856e04f2c75e766dfa62b31a49cfda828ee0e5e9713a8
// input: apps/web/app/(main)/admin/gen-ui/page.tsx 0962908ad1978b424114a253acb9e9320507e88ab9a5f8494c5666e547c959f9
// input: apps/web/app/(main)/admin/gen-ui/preview/page.tsx b98018f5f692e022037b87c3fe9625af6a184d6b84d81ac876596e97b696c090
// input: apps/web/app/(main)/admin/gen/[specId]/page.tsx 252f34f60f54f2d7ce886a25d8060c0d718ea4be837edf91097176c798aff110
// input: apps/web/app/(main)/admin/github-app/page.tsx 29fbeff4753998a5b802349f374a476d00807df75c312cd9c844f4fa3c0f4887
// input: apps/web/app/(main)/admin/gray-release/page.tsx 9337dbcd466d5c7d61ba52743df17115ebc211e1d6adfce76e973e332ba0d23a
// input: apps/web/app/(main)/admin/help/page.tsx 6355809b60167e903124855dfad930912fc86c3f224ca3ffded662a40c5c91c1
// input: apps/web/app/(main)/admin/home-schema/page.tsx c6548a00a21123fe32372fbc9c1526dcb81daf986353c333095ef404602d1055
// input: apps/web/app/(main)/admin/hr-approval/page.tsx 766ffdb4dc1e8a05d427cb5d2bf5ef556d02dc3e6dcb73a01ec42b43107e85e8
// input: apps/web/app/(main)/admin/hr-attendance/page.tsx 3b28aa5dc543af31846a0a41f0a67c1a3ce2be3d3f45639a7e036007e88ddebe
// input: apps/web/app/(main)/admin/hr-data/page.tsx bc34ee17af88afdb732c581c055a7a7f9c97b66c95fe0883de1e583049db8ed8
// input: apps/web/app/(main)/admin/hr-lifecycle/page.tsx c54f8b4a014a688eaf4e85a0bd9633ff76b66dd5b069a129db40834692777b75
// input: apps/web/app/(main)/admin/i18n-dashboard/compare/page.tsx 195a5b27b412a1a78925c68f7f197e67f61f085289eddf10c72f9ef7643b29f7
// input: apps/web/app/(main)/admin/i18n-dashboard/missing/page.tsx da58b66733d1e54728a5803d8d453529d3a8f8b6bc0f26d204357bbd152be04a
// input: apps/web/app/(main)/admin/i18n-dashboard/page.tsx 33eadd61799f472c8cbd0e96ea5b2ece360d88617ec48c2528bc5b8e977e5613
// input: apps/web/app/(main)/admin/identity-proportion/page.tsx 55a736c7e6f1172b6028455881191da6aabe42357ea1438e320a2633c77f6600
// input: apps/web/app/(main)/admin/im-channels/page.tsx 186fbc488dcad0bab1a1ad4b7c7ea52355a0dc43c16e5089c65ac6058a17f467
// input: apps/web/app/(main)/admin/integrations/page.tsx 9b1cf289f15de6094db2780e0ab72231f3771270b0c4a56302669453840c581e
// input: apps/web/app/(main)/admin/invoices/applications/page.tsx 18464a92869b56c28ec977971cbb4ab1b94403da3990cd150d30c88529730bc4
// input: apps/web/app/(main)/admin/invoices/titles/page.tsx 8236ae6684840be7a1ce274edbc45aa54ea2c73aa90126f5ac9a8503b5f5b1fc
// input: apps/web/app/(main)/admin/knowledge-rag/page.tsx 364776df98a45a96fef05accd4e455ad95b2b4ac3276dcaf07b25b8c9f0f4da9
// input: apps/web/app/(main)/admin/live/categories/page.tsx 79a1cc0d600581d79efe1e5eae26dda54b56022bb74b0c14a35dc2d30e72a892
// input: apps/web/app/(main)/admin/live/lecturers/page.tsx 009674ee0c54e177ddeb926c5e8bf68b42d68bdfb9b0c3485f1a015487d0da78
// input: apps/web/app/(main)/admin/live/page.tsx 2b1ae3cedd61bd2a412d7679ce682db34bd4a858e6e952dc59664b84e98b86dd
// input: apps/web/app/(main)/admin/logs/page.tsx aa3266b8e9a67db03b10cc469141df37164e4ce18a078ada3c84f0ae4372b933
// input: apps/web/app/(main)/admin/lottery/page.tsx d9a9883eeb62da65fea8cd7d8f523df0f176554a21e42314e20bf957df2fc096
// input: apps/web/app/(main)/admin/member-groups/page.tsx 4a2f23ac3b4ce383a42a123b06daa17671a87bbe18601888554b7663a984a570
// input: apps/web/app/(main)/admin/member/blacklist/page.tsx c3491c06961e050af010ae1085076c3b098c4806d718f4078ab27e3804e795c8
// input: apps/web/app/(main)/admin/member/companies/page.tsx af27e3359e8f36d7557cea171abb5efe6e496654a39e680212e48b2c6ae2dfe0
// input: apps/web/app/(main)/admin/member/company-types/page.tsx 8735f673be2045ebaf2b408f7e350d67018c40f48decae729d2d0e6931509836
// input: apps/web/app/(main)/admin/member/departments/page.tsx ba7af1a4959cd340c1e50a4b89a0e8daead913c63134be412a1b0e4bb8c76b64
// input: apps/web/app/(main)/admin/member/logs/page.tsx 9354121e7d1d4fa96ee09e8e9452f29738249cbc8be95715c6b6f83f4e55f9cb
// input: apps/web/app/(main)/admin/member/unaudited/page.tsx 01fd3c79870f856604ccda9a6c69923bae80fdacc32d564df53d65762453c975
// input: apps/web/app/(main)/admin/members/levels/page.tsx c4df5a799c289a63505f690be058f8a346ef46276c17fa13ba7894188f415257
// input: apps/web/app/(main)/admin/members/page.tsx 0cd73be6610fd3565dcdc2b2b0489b381cdf763f3bbd6c8d76476fd7c5c164e0
// input: apps/web/app/(main)/admin/menu-permission/page.tsx bc8b14d2d5a46f4cc9da1e9cef29da87dfc047dd2335a5aa236439c22071e538
// input: apps/web/app/(main)/admin/menu/page.tsx 4bec2f8ceb5d3964b47a0d93835445d87be1ed1b0b17774fe6e830616a9af53a
// input: apps/web/app/(main)/admin/message-overview/page.tsx dcd571e52385e7dad578d7d29a1bf78de371b33165122e8dba4224749bc6168e
// input: apps/web/app/(main)/admin/meta-learner/page.tsx 427c1ab28e3a6723b9f3626cb90614ccbf47915bbc724ed79f680cafb771d1ad
// input: apps/web/app/(main)/admin/mobile-adapter/page.tsx 1b7d60bcd99f1492f61af51f397aa23b81dd21593e95fe8a25457a12432167ab
// input: apps/web/app/(main)/admin/model-pricing-console/page.tsx 6b95d215bf127ea8859ae8c6e948ebe4e8d960121c014d834b0b2644fbb860c9
// input: apps/web/app/(main)/admin/model-pricing/page.tsx 1e9b100e002899679af6271d0b6617731edc44550f871acebde5a688b31d287b
// input: apps/web/app/(main)/admin/monetization/page.tsx 6971c0b7e80bd0ab6ea73a054b22da740714d49b5a5dc83b30160fb5eec228b5
// input: apps/web/app/(main)/admin/monitor/alerts/page.tsx 832f09566dd28eed0e47551521ab95b44a2ce95916b94a1e12838e40fa05f63e
// input: apps/web/app/(main)/admin/monitor/dashboard/page.tsx 5838a8bbc9fd1f330eb1e8e4b97c76868b55dd8c44ee4fc3d27f525db43ebbbd
// input: apps/web/app/(main)/admin/monitor/funnel/page.tsx 8456398dea577f8deb2d134354307dab842d5b04edd14864865ec446f6fd598c
// input: apps/web/app/(main)/admin/monitor/panels/page.tsx c90557f48dd649d321c367f5ed6054ddedc52ebcf6f1f9e8071ed9fa54550f1d
// input: apps/web/app/(main)/admin/news/categories/page.tsx 1d75475391850a660290ffd021ad2a140f4c84a6418ef73a9a9039d5c698e26a
// input: apps/web/app/(main)/admin/news/page.tsx 5e176ba7dfeb6b2b502714ce5a438f791ac6c956c23a5c61bc175c7731d74fe4
// input: apps/web/app/(main)/admin/notification-channels/page.tsx cba125dc58a821889d63fed9aea7f039ace8115594a9f4a6533a6e6fa13a9dd4
// input: apps/web/app/(main)/admin/notification-dispatch/page.tsx 031e75e7eff4e90844d4fd039bfb75dcba0fb67a04d8081a8a95440a9ef3b0e9
// input: apps/web/app/(main)/admin/notification-logs/page.tsx 8c2bcd035cb90a03d79e805281c1252d6b12e6dc19810b32c720efdf9793cde0
// input: apps/web/app/(main)/admin/notification-preferences/page.tsx 6583d039b3cac8bc779d317fb46621f7e96d41984f48ee1c5378bf3232fbf223
// input: apps/web/app/(main)/admin/oauth-audit-dashboard/page.tsx ecb1dd127c9f6f52fa99aabfb45f79cf45994318f62d2fe2b2d905ba056d3b2b
// input: apps/web/app/(main)/admin/oauth/apps/page.tsx cc749a57cddc6e3ae2544c0d00f4770c4347ef8bdac3258733c819bf386e139d
// input: apps/web/app/(main)/admin/oauth/audit/page.tsx 6cb09950297f8c1a9cd7ff1ade5eb6e7131f64d27679668c079de7abb9726bc1
// input: apps/web/app/(main)/admin/oauth/tokens/page.tsx 66de8ea76813796380ede149de7d3d2769067e941875d045906210869cc2577f
// input: apps/web/app/(main)/admin/online-users/page.tsx d94708278047fe9801f8497f6906df0db2297815aa0d79d0c2d40804b8225d8e
// input: apps/web/app/(main)/admin/orders/page.tsx 3f51b70219e198cd6479b426c2a1214b6559da5c1c3dfdf62b30ac0ce523e56d
// input: apps/web/app/(main)/admin/org-governance/page.tsx 419f77ec40b62102af73b3dffe8627e5c91431249fb4854e7517f771fafc7d46
// input: apps/web/app/(main)/admin/oss-config/page.tsx e4e5bc2a25ef9e9476a753447d89637c44eeae44b1b2c80cf1fc6a77df7b6af2
// input: apps/web/app/(main)/admin/oss/files/page.tsx ab46333334265fbc598f9988021fd74f59a08fa45d43bf2de3d6f1f3f35c87ef
// input: apps/web/app/(main)/admin/oss/page.tsx 58b73d86351998edfc6ac9f30d4d773bf958e7f0ba91042217f57b9ea8dc1084
// input: apps/web/app/(main)/admin/page.tsx b4b2ed0d334eb372eb332a8306cadeff1bd61ea1215ad0ff090fc10d2706f840
// input: apps/web/app/(main)/admin/performance-dashboard/page.tsx 409a7839a24f9e0ba7d8be2bca44fcafe3761bbdb43db1363327030333781898
// input: apps/web/app/(main)/admin/permissions/page.tsx 98ccb07b3b1208dde796d9edba7853a45b9444a6ef0b456229d96324ce4fbc70
// input: apps/web/app/(main)/admin/plugins-stats/page.tsx fb19bca5afcbf3628beda3f05d844dc5a546794fcaa0b5540e8bbed4746cde9f
// input: apps/web/app/(main)/admin/point/page.tsx d23d2e2ca54bd28adab8fd8f0421197ec96ccc5acf121526e449610ecc56ab58
// input: apps/web/app/(main)/admin/point/records/page.tsx 84cce8b93ff4de5d73447d2fdcb1c77bdea2793d9b169d2cf4fb53984af0e103
// input: apps/web/app/(main)/admin/point/rules/page.tsx e0ac619f861026e8cdeff1d3f84669e7e6562f9817d69b98963f14cab4a4b809
// input: apps/web/app/(main)/admin/points-mall/page.tsx 570d51fd3f4573f1b76d67c8706aae5465f4b9a8b8e3da2e610265c081043eab
// input: apps/web/app/(main)/admin/post/page.tsx 9f7a4542a3fb24f9ce0bf1f1eb870d72320a46ba6899653d4442fb45fdce8b24
// input: apps/web/app/(main)/admin/private-letters/page.tsx e0bff9860c159a2cc0386277c0cb4343e26eccf4a5b711b7c26b5ef3f714038f
// input: apps/web/app/(main)/admin/product-identity/page.tsx 09e52bc20ea798a9206fd30486a1a6a89f24847f8f7e6b361520421c32788b98
// input: apps/web/app/(main)/admin/projects/page.tsx a79e62ffc9b334f5c1343e1ce78b291214d34113128fee197b4c71575b383d4c
// input: apps/web/app/(main)/admin/promotion-rule/page.tsx fd31c6aa70dd31be0e774a96f3ab4a3fbdb4a98473d88ae05783a1d778ca14da
// input: apps/web/app/(main)/admin/providers-health/page.tsx ae955ef5a93590f904e6180ee7a57a826f9476e15545dcfa7144e1ff75bf3232
// input: apps/web/app/(main)/admin/realname-audit/page.tsx ca06f23d996514f149b05e9a18f84d6c62474f1ed1da6c315af374d88e845e3a
// input: apps/web/app/(main)/admin/recommendation-config/page.tsx 8de59fe4c7dd1ff03140914423c291b6b35e2434824c05472cd15e6df5ad8aeb
// input: apps/web/app/(main)/admin/redis-monitor/page.tsx b7d702f6c5626e53f4ff183f17f848ea5558af1f205bb354a4441f3b3143b229
// input: apps/web/app/(main)/admin/refund/[id]/page.tsx 4f59dac8a3a1c8070195e179f88ee57dc1024c88d59d0fec3e7107d0b4d0dd36
// input: apps/web/app/(main)/admin/refund/page.tsx 6ef8b1384ca401e540a20eb0607e45386dba653255324d61d7f328cf1c6f1061
// input: apps/web/app/(main)/admin/relay-param-ops/page.tsx 34828a76c84c910180bfc09ac2e23cffde1e0bea8a60c30722496058b8f9b3f2
// input: apps/web/app/(main)/admin/relay/account-pool/page.tsx d60850a25ed79817db0d7f52386105fb7009f51878c054884455d34a6c44eefa
// input: apps/web/app/(main)/admin/relay/alert-rules/page.tsx e9db9b51e6b3e3712fab2338c5f1b052c1b3fb7e1eb9d04063f0b41b609bf531
// input: apps/web/app/(main)/admin/relay/auth-sessions/page.tsx ded84c1dae7bb0311643aa41e079934a40a9c55f21e0c5c5c24835d2648b989a
// input: apps/web/app/(main)/admin/relay/capacity/page.tsx aac3648a494f6c4ae4c4492ee3fc66e3b14c77b1338eb7c7bdf1d855817c9881
// input: apps/web/app/(main)/admin/relay/channels/page.tsx dcba4c86a109c26cd65c38b292e3e54f71ec3dc811f9629f9e47f81851b42258
// input: apps/web/app/(main)/admin/relay/data-management/page.tsx 91c4c84d54c7cd5b9b8903e25a76179948d8ee9b2d7eb184d3396fd67069796d
// input: apps/web/app/(main)/admin/relay/discovery/page.tsx 0fc2dcaf31df931e68425a3fb1c8b8d68e4879de012ceca655b23232d52c6b4c
// input: apps/web/app/(main)/admin/relay/enterprise/page.tsx 430532e189a8c39e247b913d3efa67895027f8b2d0a1f5cbf88f106904681f20
// input: apps/web/app/(main)/admin/relay/error-rules/page.tsx c8499377627d3f52e7d86ac39f418d06563e9062b5a826b06f782e50b753c05d
// input: apps/web/app/(main)/admin/relay/insights/page.tsx 6bc9d08b10b96675bc9081a198f3ef54f01ec3f6e0f54a01535289c420ec8316
// input: apps/web/app/(main)/admin/relay/key-pool/page.tsx 1698da8a7f4ba9271455e4fe8496fb4e181f0eafd908df031f4ab6d65bfdde73
// input: apps/web/app/(main)/admin/relay/key-scheduling/page.tsx 7312ee24fbb580d43d06c5f91b5475108a7daaff5a91e1fea1d8ee37c0e6599f
// input: apps/web/app/(main)/admin/relay/logs/page.tsx 69b661578ed71354cc009dd2b0371097804212c48aed13d867efa06439994e35
// input: apps/web/app/(main)/admin/relay/models/page.tsx bb64abf11b12c8a077b93ed18882f19588090d2c1afa7fe20b9d885311455ab5
// input: apps/web/app/(main)/admin/relay/overview/page.tsx d1b0aef25a373c85be7e10f591f0951dcf69507a931d124a6310dd4434f17f3e
// input: apps/web/app/(main)/admin/relay/page.tsx 89871a20bc0885df8aa99adac30435dfa0335d674f70c5f02caea91ba1e4d042
// input: apps/web/app/(main)/admin/relay/peak-pricing/page.tsx cfc7469792c3d656c13d2dcd986e53444dff1be667b7aea06f174920528b3aff
// input: apps/web/app/(main)/admin/relay/plugins/page.tsx 1100acdb73e7dd2029e0cfdadcf8aae1e7b790bf1ba3ebb14a80bd989505887b
// input: apps/web/app/(main)/admin/relay/prompt-audit/page.tsx 4d7c1e55d4c33053e2d3345f79366fdd619111d18fac5c3d648d7db731e030c1
// input: apps/web/app/(main)/admin/relay/tasks/page.tsx 200a32d9bff44fad61a183382a483a9abde20619541812f61ff251c1c13c035c
// input: apps/web/app/(main)/admin/relay/user-attributes/page.tsx cff75909cd2a7d80b1a16891b36ddbdba936e40bedf40853d69ea5ef53d288ad
// input: apps/web/app/(main)/admin/resources/categories/page.tsx 5af796cf40f01c11940a753a905928e27857f80e742a562ebeba8bea6a6c9f79
// input: apps/web/app/(main)/admin/resources/page.tsx ef3cb85197b64ad5c924eea86be7bfe9db6ea3901605c758d43dc704ee492aa2
// input: apps/web/app/(main)/admin/resources/product-categories/page.tsx 751eb565b4d4fe91b8a27d497a88766ad889e97796a8b25c5f0704aea857065e
// input: apps/web/app/(main)/admin/resources/products/page.tsx 4065252b8ed5ccb056c565ab5f42930efcdf2c664b9b1ec15e8718024fe61b40
// input: apps/web/app/(main)/admin/resources/tags/page.tsx 1080db23c6e4dadc47ca26db3be46c54ba4fd60cf119501dfd21ab3674aefcd1
// input: apps/web/app/(main)/admin/revenue-stat/page.tsx 751100736941a75b043dc36bc8e2f30e026a8c61bbec2c2246b2fb57129fcb75
// input: apps/web/app/(main)/admin/roles/auth-user/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/roles/page.tsx ced58c0003343d4d614bce73736712f709e6a51d94c537d0433775f3e7a7a133
// input: apps/web/app/(main)/admin/roles/select-user/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/saas/[slug]/backups/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/admin/saas/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/admin/saas/certificates/page.tsx 4302138c1967bb50e6effecebe9e5d23092eea647dd0c4a371f70fd7e8b7047c
// input: apps/web/app/(main)/admin/saas/metrics/page.tsx a25d97b5be7db53f96030a0a42ad62ea2d217cc94a98201b91263b60fe82ba11
// input: apps/web/app/(main)/admin/saas/page.tsx 5fda043e48856f018c3519fe53404ac12116bcf232cc3c37629477d5c3296619
// input: apps/web/app/(main)/admin/schedule/logs/page.tsx 5a6a124edbac35901f6ce11d49cef26f9131c06e2b46c908d6c95b73742cae4d
// input: apps/web/app/(main)/admin/schedule/page.tsx 0f12968f53307d872b47527b784faa8aa6c9c44a546d156e98f3b1044b392463
// input: apps/web/app/(main)/admin/search-hot-words/page.tsx 80be6ed95457adcb3e00412b3ad8b6059d17cfb5938c760c83b2416d3ca7a7d3
// input: apps/web/app/(main)/admin/security/anomalies/page.tsx 6b892c1be9168d6fd5872d089089c4e329c94f4493871f1edffe61ff8aa83adc
// input: apps/web/app/(main)/admin/security/ip-reputation/page.tsx 90a28f4f466b975fd55b1edfaad25961df11039c172da8e8108ac99c469b31ed
// input: apps/web/app/(main)/admin/security/threat-dashboard/page.tsx 5e3c010c93edab5129f5bbdac8b61499d78e6ecf3c688a93f88f8459fca1c890
// input: apps/web/app/(main)/admin/sensitive-word/page.tsx 8bc0490e6fa7d5607b871e09bf5f57f718108e5a640081011262f47151c7aa24
// input: apps/web/app/(main)/admin/shop/funds/page.tsx 34b9e89b96a47f6627cdffc75c6036fbd0efaa4568cf576a4f18d226257c74d5
// input: apps/web/app/(main)/admin/shop/products/page.tsx ad1994c56a204d140d880ec9b8c7749a2edd76040c0bc905b97bfe7ba8beb8c6
// input: apps/web/app/(main)/admin/shop/withdrawals/page.tsx e2cbe6c52b334aafb523cb90d5eef2524cea11bf2ac38c7b7ba170d200289191
// input: apps/web/app/(main)/admin/signin-rule/page.tsx 557941778bf82afe476fd68a464df1e3e7e32970ebeffa854241a903c29f191b
// input: apps/web/app/(main)/admin/site-map/page.tsx 63a74a39fe3a9d079e7731c9c5c2650f1f6a1bc6daf08a0dbfcd5897ed1b433a
// input: apps/web/app/(main)/admin/skill-batch/page.tsx 9a1620a9a238be1032e16df66e8d54b3884467e63ab48bb0a7bfb389ad2d9370
// input: apps/web/app/(main)/admin/skill-categories/page.tsx 76931b223238a230ec4f255544ea810a852e696531286de049940e37a5e286e4
// input: apps/web/app/(main)/admin/skill-market/page.tsx 78c2e46871c57a59cb173faeef72a628a091610843136126c69672f4292bd7d9
// input: apps/web/app/(main)/admin/skill-stats/page.tsx 341d25f42f96f68eb6d4b2e33098f9b437294fa08f2f5fec54806456e452b427
// input: apps/web/app/(main)/admin/skill-versions/page.tsx 13f5ec31321b080140784d8f06826b4cbc04866ea9cd878d545669d064ccc722
// input: apps/web/app/(main)/admin/skills/page.tsx a384f428eccaa8784d1c6d265fdd1020b11cbdfbdfb7fcec18b9f190c2e96888
// input: apps/web/app/(main)/admin/sms-receive/page.tsx fe9ad48b1bf9be6a07e6df47e9eb0d3804cb50ca23f26e47d18b137ca46b72aa
// input: apps/web/app/(main)/admin/sms/operations/page.tsx 73895a7af542bfd9367133ef21f653be6a99c23153d73355a94a9d81dddca7b8
// input: apps/web/app/(main)/admin/sms/page.tsx 9ea64e07e8b032dc10c0505ef85b9dcd6edcebe67608f336f8c56c10c48e6fbc
// input: apps/web/app/(main)/admin/social-insurance/page.tsx 898d311ee91f54ffd8e99feeafc960948b8b4baaf59ae5295d6146321842b631
// input: apps/web/app/(main)/admin/statistics/page.tsx bd7897032bbc9cd86f680e55be861dc46229d9657893e38b521f86543d1ab1d6
// input: apps/web/app/(main)/admin/system/login-logs/page.tsx 0cf9c0cabbd43e39019efbca5cdc689267c308d69a8d99c1f0000ebef08113f9
// input: apps/web/app/(main)/admin/system/monitor/page.tsx 5cae393a9a21563be882e80cd3a0073eb944a10a88a9e1122afc4992c6d2ad90
// input: apps/web/app/(main)/admin/system/operation-logs/page.tsx 3f742f5ea674ffa44c678f7815b0d429ca2cb402a8433488ed719c4adfb2f629
// input: apps/web/app/(main)/admin/system/tasks/log/page.tsx 80c1aca4be71c6e87d79cdaf719448d2f0e54c51b7f9f2f43f1391b33c344677
// input: apps/web/app/(main)/admin/system/tasks/page.tsx 83c0e0947c4f577bc20ad78fbe18535770830d05fab0ef88f983a2ae4849dbd4
// input: apps/web/app/(main)/admin/tags/page.tsx d10b85159d20f07c17c5f57394dcdf2a16c86c9147a55fadf7af6180ab97ce8e
// input: apps/web/app/(main)/admin/task-developer/page.tsx e0d0cbc6679d08d7e5649e9591066cf5bc181d3cea480b7508a1c81ca94260c5
// input: apps/web/app/(main)/admin/tax/page.tsx 1497f25a3779c7d077fe65657c9cf944dc535ac2ffa2b4f5ec868c1add3cc9bf
// input: apps/web/app/(main)/admin/theme/assets/page.tsx 053bf4247f4ab7c1751069b39666489fbf7828a863eec384d991c8d7776c7295
// input: apps/web/app/(main)/admin/theme/colors/page.tsx 414ca6acf063c35c8c95b617fe14d601ca6e64b9d205c788beb7a3cc16b2f98a
// input: apps/web/app/(main)/admin/theme/create/page.tsx 5da5da99bef8a0db729dfa6480fa6b271c08dbb4975993bbb4c2435507957d30
// input: apps/web/app/(main)/admin/theme/dark-mode/page.tsx bcc2d62c1a238d903c18170c340ce289f647627b4d258a33011dee0bd20072d6
// input: apps/web/app/(main)/admin/theme/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/theme/export/page.tsx af89191a05790dad7a2751493bb5ae1c682ee136ac0ea3d0abe12ddc7f13d568
// input: apps/web/app/(main)/admin/theme/fonts/page.tsx c90a09a55e6fbf21cab458fc55ad1b81fb38452ff156b16571876c395655e0d3
// input: apps/web/app/(main)/admin/theme/page.tsx 67ea5b2e5c662dc5026b77c816e21d2bed8aa56e7341b08d6de5890a7cc207c7
// input: apps/web/app/(main)/admin/theme/presets/page.tsx 76c397d4cf023c8cbac875e8ea6d5602c21c1e4a63822231f0d1b68f88ac1906
// input: apps/web/app/(main)/admin/ticket-reply/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/ticket/page.tsx 68954406f248ef3f0350265c8ddc22ca279614f3e2a9fc4d23989b7e223cb949
// input: apps/web/app/(main)/admin/tool/gen/page.tsx b7268039ec0d2b0f5faf9efa03e980cab3fcffeffa1d6fcf6b1dc75a06c44048
// input: apps/web/app/(main)/admin/topup-config/page.tsx 5ad068069ed2696e7003a6b1e912063a97e24210089c4c8a2eda7b49ad24a8d3
// input: apps/web/app/(main)/admin/unauthorized/page.tsx 4534bfa44f79ff8e2bf13b2a2ad26b24f0684283af672059d518f5eb21b3af42
// input: apps/web/app/(main)/admin/user-agent-assets/page.tsx 0fe240be5fe71548b44d42baa8a3b906430b49b1005137faf0845012660e4e41
// input: apps/web/app/(main)/admin/user-agent-audio/page.tsx a43d49b6eb232dd277ef3896fc3a483ec71e3efbf556250b613c4719e93bd491
// input: apps/web/app/(main)/admin/user-agent-context/page.tsx 0d2802ee67f5166c82a1d589b40f0f5031986b4d87e68a7cc8d5ea854e100dfe
// input: apps/web/app/(main)/admin/user-agent-image/page.tsx e4106bbc18b06dbb384f7767c88896a532e0ffc05ad940a77368aa48c3f1b920
// input: apps/web/app/(main)/admin/user-margin/page.tsx 1494b33a8853b7697e4c798738fa06d9b997088991bfd100da9e9bb5e6865890
// input: apps/web/app/(main)/admin/user-stat/page.tsx d6f47abad335d182b87503c29ec0d24ee674bcb9d52cb4624b799e4578bbf6a0
// input: apps/web/app/(main)/admin/users/page.tsx bc5e51505a8583a914a399cf1f134264ca846ab2861442c7dc76d2e6d9756f9b
// input: apps/web/app/(main)/admin/video-logs/page.tsx 91805c108159a674255a730b05bf2ceefa9e2595efdb8d1bd47254c54addd9a9
// input: apps/web/app/(main)/admin/vip-enterprise-leads/page.tsx df22cc3e419bd9bbed9850fb545c46e1d5e336b3317035bc250063fb3a3c1070
// input: apps/web/app/(main)/admin/vip-funnel/page.tsx 762f09a0f1fd01cd4518170d8beb6fce41746dfce91bcebc1d5d1f620b79528a
// input: apps/web/app/(main)/admin/visit-tracking/page.tsx 6eceb28a5df7f5c30dad55467b7e1646cd8039b152ae4fff7f2f7c7cce191566
// input: apps/web/app/(main)/admin/visit-trend/page.tsx 80b5bd82c57eb337cea5ae44606aad2698d5f6073fe4bfc1e6d4faee8c2a0dec
// input: apps/web/app/(main)/admin/wallet/page.tsx 8a202e988367afd70d9282fbe6646cc3a6adae6872d19ba4880bc7dba92b7785
// input: apps/web/app/(main)/admin/wechat-hub/page.tsx 83b71c39acc048a06165b74a7735c5ac2e50047fea4252db12d2e7634955cffd
// input: apps/web/app/(main)/admin/withdrawal/page.tsx 22374a730ebaf765dd1033894b635f2b7874decd7c81d614ff39379211ea6d65
// input: apps/web/app/(main)/admin/workflows/page.tsx d688e764ad63eafed37fcf0b5a37b9b0f88bf2c319574c2a440a140262d19b22
// input: apps/web/app/(main)/admin/zhs/page.tsx 29b6e90ffd96cac1acdc1a20a7d30aa46f1066bbc44dc4e52de6a59b693a57fb
// input: apps/web/app/(main)/agent-canvas/page.tsx 1b33f7ec304881b404c28d68d8c69b41e41d60d3866828ff2c9c2fbe7decb232
// input: apps/web/app/(main)/agent-kanban/page.tsx 407708aa64c2e3312a29b075597f5186a32517d3c250659b2a5c20e08839af12
// input: apps/web/app/(main)/agent-plan/page.tsx b9bfb43736fa7955ec0aef8ff68c5bf1122fd3eedbe520f3e5adac1361974473
// input: apps/web/app/(main)/agent-plan/progress/page.tsx ef0f72869c5cc930b655d490cc9ede38f6f5648881f802850933a17cd9b593d1
// input: apps/web/app/(main)/agent-runtime/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/agent-step-recorder/page.tsx ba1bfa14b13342dd6a456103117783fa18483c93a4fed04fdad4510391200630
// input: apps/web/app/(main)/agent-teams/page.tsx e046b6863da0b5210edf2e4c8cf253e0c3f6896359f03290273eb1e0176a42b7
// input: apps/web/app/(main)/agent-timeline/page.tsx 6a049faf18304ae71eb69953188f5cd49acefd74f787a0b95a833edc8c59cef1
// input: apps/web/app/(main)/agent-workbench/page.tsx 8201e732a9c76869d77abf247b5a7b0a4f309602334a2339e26486d0f25289b5
// input: apps/web/app/(main)/agents/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/agents/categories/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/agents/categories/page.tsx da1b1feaf93840a40018c89b6dcd1583993cafe774c101ef098dcdc84f174b4e
// input: apps/web/app/(main)/agents/create/page.tsx 989d6890c634324e7c0177d4e429eae41c69e0e3f75d5af679b48e3add8ae2c8
// input: apps/web/app/(main)/agents/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/agents/featured/page.tsx dd13738e86bc295c50dab332e2f89e6bde9a23c1e33a665691542bc6a360302b
// input: apps/web/app/(main)/agents/my/page.tsx fc19e5327fc4473c0c3d0bcbf42b9ef46b0e66c30af1b4fb05f442c8eb8ebd83
// input: apps/web/app/(main)/agents/page.tsx 5dc6f48313167a0c909132092ba06c24f9153bf4e1b0e3f1701c9304a00d3209
// input: apps/web/app/(main)/agents/stats/page.tsx e66373860081b94b70dcdea83b1f13394a181f5000ef22265a50efa01593bfd3
// input: apps/web/app/(main)/agreement/[type]/page.tsx 29a3ab633da2d39704e3ffb8ed3108361bbc1dd3c79ee654c6619e23ca0bb01e
// input: apps/web/app/(main)/agreement/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/ai-career/page.tsx aaa4567af25774be29eb5344e2f69e639d640b1185ff8d3efe03c30642ed8afb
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
// input: apps/web/app/(main)/articles/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/articles/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/articles/hot/page.tsx c1723520b30be317ae8162592da6b0a47529c1dedb368f08c8fd38740c6e3386
// input: apps/web/app/(main)/articles/page.tsx 1a337270ada1b67a2445f2b4d2c3e053db75d4daf06962744f9b60616d77607d
// input: apps/web/app/(main)/artifacts/page.tsx 4c46e346d1244aef54ab5c90fbd97bb05af9ac9cf9854488b3656ba0d1460a39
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
// input: apps/web/app/(main)/boot-status/page.tsx 001c79166360e17f967a900b41458176b48681c67e8ce2ca3638a6c4bb9ca35e
// input: apps/web/app/(main)/business-card/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/business-card/favorites/page.tsx e23aa025f0075696bdb4f70684fe1ee25011bc5b4e7c5990aa95e2fd00cc4cbc
// input: apps/web/app/(main)/business-card/page.tsx 1f924daeb1424cbfa8b202f683b47b627e864ae0c6e31d626ee61690107f84ee
// input: apps/web/app/(main)/business-card/share/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/business-license/page.tsx 4583eefb4fcfb70924e311044339a0019c135c1c6ad809ef41197c4390abae00
// input: apps/web/app/(main)/capabilities/page.tsx 552dc2bdcbde10f12fdcd5314855deb0572235ca89a39153b3f118697b7929be
// input: apps/web/app/(main)/capability-apps/[id]/page.tsx a9b16b439a0d9227f3391b8c7929f6be4118d06f25a8930be5afaf8b58e5d841
// input: apps/web/app/(main)/capability-market/page.tsx 9e5d247587375c9ba8480f6324b75165958c53b965e6463b464a879f6a3573c3
// input: apps/web/app/(main)/carte/page.tsx 02ee452184df03eae7e5717e5ea8a64ad36ca17a6dde15b055ce282150673624
// input: apps/web/app/(main)/certificate/[id]/page.tsx 5dcc5b5105320a0545f6b5cee21fa59b7e585f99d35b43760a431322aff0dae0
// input: apps/web/app/(main)/certificate/download/page.tsx 384b1690d335cea8302c3265396fc48b064caf2b61fb1c95e4d7c55747951050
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
// input: apps/web/app/(main)/cloud-run/page.tsx e6f22a953aae6ac6ad39b9df8b7d24e1d631936757e87e9e2c63808212c108cd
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
// input: apps/web/app/(main)/docs/rag/page.tsx 312e6c9cbc1b35136c82e067e1ec4e1f55eed6a5c6e49c6efae699fb36cde2c0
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
// input: apps/web/app/(main)/edu-ai/policy/page.tsx 98f7d026c5bfc9a0391174549be09c894958d2e65fe725773d058cfeb17d1546
// input: apps/web/app/(main)/edu-ai/tbox/page.tsx 06c3936a6bf8f1f950cd3d8626fcc034dadb7b996e27ba71df3835447193dde4
// input: apps/web/app/(main)/edu-ai/video-compose/page.tsx 289cef4cd5d9da06ebd348833de928a0000ae3aa63f5cfb301564d054c3c611e
// input: apps/web/app/(main)/edu-ai/voice/page.tsx 9f01a091ba59f166f982293c5335f9c2bf2de16685e2bd689bd06896f67a337f
// input: apps/web/app/(main)/edu-points/page.tsx 58367dacd59e05c2e1a40a9c57a95d693bbf3e5c695e047e3433ab53de5bab93
// input: apps/web/app/(main)/edu/attendance/page.tsx 641d6e7944597cf19f12e1971656f477fff45be919c42edc21cc48ad553f9d6e
// input: apps/web/app/(main)/edu/courses/[id]/learn/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/edu/dashboard/page.tsx ef41afb5ff262d490ae0b45735c6f49b79c9056d1471cf960ff1155efd709513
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
// input: apps/web/app/(main)/faq/page.tsx d0194c64b7ced40f5ad7462f7d5fd75cce8cdd309f0f4475ba89a32f334199ac
// input: apps/web/app/(main)/favorites/page.tsx 565250e2b2eb401703b0ec8e8eb307eccd216fdbede7554cc9fb46bfb7d38fc0
// input: apps/web/app/(main)/feature-center/agents/page.tsx a4778b194280d8bce00733e48aa5b13c336662facaf3e7e28242955b30c82e80
// input: apps/web/app/(main)/feature-center/apis/page.tsx 24981d0c39572a31a930fea01a8efa5d256affc290e175c7e8de37b7bb83f207
// input: apps/web/app/(main)/feature-center/documents/page.tsx ff83ac81c208d20ab107dce8319f7fbb0b33e08307dccd5e8df625284641344f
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
// input: apps/web/app/(main)/learn/page.tsx c44f56f15787a790f07fbab04ffe7691e7ef77417f7c1c649305a520145eb12d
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
// input: apps/web/app/(main)/master/approvals/page.tsx a6b528253e38766741e0e7f845b9c9222a865721c6ae422eb4ecd9d42158aba0
// input: apps/web/app/(main)/master/page.tsx 5208f5843e622cfa445f48ffec91f5c3c3743e6c0816d7a1562d65d3d93b4ad4
// input: apps/web/app/(main)/mcp-projects/page.tsx b1fe1e3eaa1bae52977cddcfc6a624ddb21cd2e0234c283bf05b7185df5e1451
// input: apps/web/app/(main)/mcp-store/page.tsx 9eef5040f103a881b79a3ef546bcc1418cd6e88d90f8a836ac9ecc0134d485a6
// input: apps/web/app/(main)/media-tasks/page.tsx d2062527d7a7fa8d76013d0a83258b7a53628a3cd7fa7cb2d19d13d29f773456
// input: apps/web/app/(main)/member/addresses/page.tsx 9491feef5f9569e598854b20172b4ca2e301609c84bca6424b5bcf26dc507bf6
// input: apps/web/app/(main)/member/benefits/page.tsx af4e9cd931b63fdf956dbaf9bc9fcb7b257f68ac548f993df6af64ef76183d4a
// input: apps/web/app/(main)/member/coupons/page.tsx 3a91f3628211c4de5cdea0bfba10d255d95347024f03a3fd2029d7c83b46463a
// input: apps/web/app/(main)/member/dashboard/page.tsx 23c90c18230bc6d287e7af274004adaa0612dd3c33633aba298cb71e305ef496
// input: apps/web/app/(main)/member/exam/record/page.tsx 79b1348f7714145a36b735817ea790ccbe35300eab133c35cddf46fde5372a44
// input: apps/web/app/(main)/member/exam/sign-up/page.tsx d543cdfe6c123af15ad68a56548d316e694c4d9cd49cecafe1c896ea5dec50a9
// input: apps/web/app/(main)/member/history/page.tsx ab2065350d5aaad0a661d4d8b26992b1d405b562125aa9d6d057b6953b84dcd3
// input: apps/web/app/(main)/members/page.tsx dd7ecafa52a4019314119737672cb22433af4d39ef93ffb8df5501f01d541e4c
// input: apps/web/app/(main)/memory-manager/page.tsx 081ccc452a881a8cb1acdad7afb5de537068542852843998f47228196d3ee606
// input: apps/web/app/(main)/memory/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/memory/new/page.tsx 8d6ff08ceb8ca5f4cabcc8cba81d49edf645f0acff2e9185908f6f8d76dab9b4
// input: apps/web/app/(main)/memory/page.tsx a43ddc291fa31cbbdfa7d4ae884f10710552593c0b149a01af726d50c9d6e974
// input: apps/web/app/(main)/memory/scope/[scope]/page.tsx d3cf5def475b03c0fd96f57fa00a6557e248e9439786c0875dad1c82b69d41fa
// input: apps/web/app/(main)/messages/[type]/page.tsx 749b9152f64d21ebf7c802ace8b671b09134fe44726fc2185d6e5825369c25e2
// input: apps/web/app/(main)/mobile-dashboard/page.tsx f842ccb24512e07fcec014c94c08af18d0eeb34b699579956b0202688479c55d
// input: apps/web/app/(main)/models-pricing/page.tsx 7bfedb93e3f97f73026fb23da0e4eac53fed9c6d1065c1bf2c70c5adcd7101d4
// input: apps/web/app/(main)/models/channels/page.tsx 594ff458d743e9332b9b904df359a6edae2ca93c0b9b46f57432bc11d1e2272f
// input: apps/web/app/(main)/models/contact/page.tsx be244f559b0218924f06c2df9b42d0a5006be06fbbd40107b8e49f295e6fb82a
// input: apps/web/app/(main)/models/eval/page.tsx b9e1b0683fcb1657d4149ac43b77bec03017885ce668802d0dadb645788733bf
// input: apps/web/app/(main)/models/openclaw/page.tsx 99a5ccf19c23976d5a654d107477c2af42d44741eae58d7b2bb07554eb62dc1e
// input: apps/web/app/(main)/models/page.tsx 93b1f5f4d2aac5da5a5e7f5d501da81b14d2a57e6573939c489d2585301a44e2
// input: apps/web/app/(main)/models/prompts/page.tsx 79454d7c11dece7e4f0e5ad762befe72cbd246e724c79e7dbe0622aa39782fa8
// input: apps/web/app/(main)/models/trajectory/page.tsx 7f3e0554b5850260d1ea3daf6c6d0e30775b6e842ea7c52a4c6bba6cfe273585
// input: apps/web/app/(main)/models/usage/page.tsx 4b4ab873dcd88c9020cda66837de276ffd2911afb84cb950fea00083312213ba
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
// input: apps/web/app/(main)/points/page.tsx a18050fbb4e1e671178dbe61a5a1667363a81a09fa2d61f7837769be86cc7fb5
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
// input: apps/web/app/(main)/remote/page.tsx 2416073e91920831a33e823ffdac31f2634e31833592f6ee36f87c5d47706621
// input: apps/web/app/(main)/repo-wiki/page.tsx 93e99ad3d7a5c11369c0b6d5f58d6292cdcfda5852cbd6f770eb7ca23fb6a5c8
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
// input: apps/web/app/(main)/settings/page.tsx 98d7cd9640b08b03fd6338fb75b8e87c242ac3915da0b63d323f5382cc3a77bf
// input: apps/web/app/(main)/settings/preferences/page.tsx abb7c8a985f0d10c5d44c13e32642dbbd7e0f82666417ba2016da3ada478afac
// input: apps/web/app/(main)/settings/privacy/page.tsx 811a7492e11c5befb0ad9dba32aa2b02a1dbe54bd417b952415bbb1afe1f1724
// input: apps/web/app/(main)/settings/security-log/page.tsx 870273b68b6396e87540bb193dd26f830bdade04309cfd477f206ee806f2f028
// input: apps/web/app/(main)/settings/tenant-apps/page.tsx 2dde532de519a3d8521ca36aa195921fc940d15db9617d8c45a1827dcac98779
// input: apps/web/app/(main)/settings/usage/page.tsx 07ef54b204561a9c6cda33f325410b673cbf1e4e860c54f13da41b576eaf52d5
// input: apps/web/app/(main)/share/[code]/page.tsx 167c448e4b4a8fc29be5687451d9507f01ee71ce9633cc34fae01875dea45992
// input: apps/web/app/(main)/skills/market/earnings/page.tsx 8de63839b106c310dac56237e9255e4c9f3011727a1a572762fed50a77e54097
// input: apps/web/app/(main)/skills/market/page.tsx 38f1a7352a6fcfe17cd85c720a5dfb7d76918c0a38ef5e0b79f84563ecac1f65
// input: apps/web/app/(main)/skills/market/purchases/page.tsx 78a7458174f06cab3e6767532dde6277607269abe8749be648f0ec765b7ccd29
// input: apps/web/app/(main)/spec/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/spec/generate/page.tsx 3a3bbaf8edbafa6e572f664fe9ec0e5e237e5a7feb241002cae38b25b218395b
// input: apps/web/app/(main)/spec/page.tsx 0f59821c94619cfbea36a147e29d4d21ab8d28e0c86c0c096501690e48e129d0
// input: apps/web/app/(main)/spec/templates/page.tsx f3282599480c275eb848bde5aacc8c3b7d51e7bf641c93bba11d4fcc0cc39e85
// input: apps/web/app/(main)/sponsor/page.tsx 68880f94f6ba6021dd6f4353d3fd40a8b20ed6a6fa2dd24738f63b42aa01a3cd
// input: apps/web/app/(main)/stock/page.tsx 9c581102c64fa9d5e14f9e2757c14088e0b1874acc479c54cb9316a336599127
// input: apps/web/app/(main)/student/certificates/page.tsx 275ca6d4cbfbea1023d69814ee11e08158f9b0542854172aee2b315487dd3543
// input: apps/web/app/(main)/student/my-articles/page.tsx 7c93fd868ba02787d021c5eead6eaae9d01de6b7b2ca1b49f9147ed38ed0c753
// input: apps/web/app/(main)/student/my-asks/page.tsx 1b70408c4561e2f0013bfe3ba7c994d84f615402cd014cf2c97636767a1d63e9
// input: apps/web/app/(main)/student/my-circles/page.tsx 28b39e6d2f29a059a3c4c78550a0e06f15ded21e8d4a67868e463f6393138ee9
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
// input: apps/web/app/(main)/user/profile/page.tsx 4340cccfcff4f9e51a04af71215d138849eb2a4fa6fc5f14e60a2b5421abbd8b
// input: apps/web/app/(main)/user/qr-code/page.tsx e06e8d8b6465fc55882ba873910862cb81498829654a6e42d9f2231358b55e8d
// input: apps/web/app/(main)/user/realname/page.tsx ce1f697302a95e29343ca2f596b19ffb2148b9e3538d5f5cf6c77e21b1388807
// input: apps/web/app/(main)/user/sign-up/page.tsx 524d9239b1c452e1dc955a549959c16b584b8d27e9b5da6390d32040c5663bd9
// input: apps/web/app/(main)/user/subscription/page.tsx 740404d99f95da00bd130bb6efc794f47d829316eee4119326f70c05fc21c33a
// input: apps/web/app/(main)/vip/credits/page.tsx 157fdd080aa31aca772c6af8786986ab16b7f6dcb9ee08dcdbb8a0da00f38958
// input: apps/web/app/(main)/vip/details/page.tsx 47d356812c1b9b7e655f24a4667a804575da06cf6b5a1c60153cf5f3a037c6e0
// input: apps/web/app/(main)/vip/enterprise/page.tsx 20eee970db7c8927b08d294c20232aabeb24fc6eb26d8876b3b5c1aea5803cff
// input: apps/web/app/(main)/vip/license/page.tsx a4d1717598aa432e5b3f7dc9461a3c4563fcaca3763642bb5a22c6aceee83d08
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
// input: apps/web/app/(marketing)/page.tsx 74088d1161d184463680c0d55c4f4b61d623a4c80d4a6c3206cf11cf41da5d3d
// input: apps/web/app/(pilot)/shared-pilot/page.tsx bc55f74a3df9675511bf5b0f9f295448dd9d92ba834235b35c5fcc08e817a6ef
// input: apps/web/app/browser-pip/page.tsx a698e3124224fcc0ef69cadd6004e91a50090b2ba44a55ed2db654a74810526a
// input: apps/web/app/e2e-harness/markdown-stream/page.tsx da979112451fb93b65b21a631fb27e6c3fcfeb2d8f9a89f7f69d12a52cd98f13
// input: apps/web/app/en/agents/page.tsx 1f60fa092a419d939057230dd57c71fce0d6ac90cedbcb8ce176ad0fc1c90ae4
// input: apps/web/app/en/docs/page.tsx 52571b8e33f8b5890886b06d6842ab70c23e222d38151d6c2af8aea2a0fa5ce4
// input: apps/web/app/en/models/page.tsx 36e19d738362fe71e211f50a6e44764b8a1d5d0810d70f682e8b4a72659617ef
// input: apps/web/app/en/page.tsx 66d82e595915d675de63e40530e8e5649d9e778f84034459c2bde1ec75beec71
// input: apps/web/app/en/pricing/page.tsx 983f8a4417cf6856903402dd58fc9df5e0a440d98cc38a280402101a09f0263b
// input: apps/web/app/forbidden/page.tsx 7e66da391b84e4d0d9f04663f7080dd7ac926b44bd5823780a5e3bd88d9d990f
// input: apps/web/app/gen-ui-audit-verify/page.tsx 23578c6aae8c3e37d2d647684a37dffa129e7275846fd5424ea050ff8e43e8b2
// input: apps/web/app/h5/share/[code]/page.tsx 167c448e4b4a8fc29be5687451d9507f01ee71ce9633cc34fae01875dea45992
// input: apps/web/app/login/page.tsx 3f64d0db525b883d412f8b20361a03067da26adac4823aeec328fd0ff74e89b5
// input: apps/web/app/m/master/page.tsx d95caca5f7c084a46b1d27a42a4e295138eb3a9aa6612d70a70408bdd4b78102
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
// generatedAt: 2026-12-14T05:16:04.458Z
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
  { path: '/download/:platform', param: true, group: 'download' },
  { path: '/drama', param: false, group: 'drama' },
  { path: '/e2e-harness/markdown-stream', param: false, group: 'e2e-harness' },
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
  { path: '/edu-points', param: false, group: 'edu-points' },
  { path: '/edu/attendance', param: false, group: 'edu' },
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
  { path: '/memory-manager', param: false, group: 'memory-manager' },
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
  { path: '/share/:code', param: true, group: 'share' },
  { path: '/shared-pilot', param: false, group: 'shared-pilot' },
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
  { path: '/user/:id', param: true, group: 'user' },
  { path: '/user/profile', param: false, group: 'user' },
  { path: '/user/qr-code', param: false, group: 'user' },
  { path: '/user/realname', param: false, group: 'user' },
  { path: '/user/sign-up', param: false, group: 'user' },
  { path: '/user/subscription', param: false, group: 'user' },
  { path: '/vip', param: false, group: 'vip' },
  { path: '/vip/credits', param: false, group: 'vip' },
  { path: '/vip/details', param: false, group: 'vip' },
  { path: '/vip/enterprise', param: false, group: 'vip' },
  { path: '/vip/license', param: false, group: 'vip' },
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

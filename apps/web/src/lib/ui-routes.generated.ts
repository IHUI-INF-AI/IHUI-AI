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
// sourceCommit: f1401ec30804ffdbe48ca0ba7e594c02b7cd7efe
// inputsSha256: 9d3565fbf8c61f5cd1466f919be4e556fb97e58a9ab1ba9c063d5ff907a36092
// input: apps/web/app/(auth)/apple/callback/page.tsx 89fcde351942f1e6cd19e976c3fec39222e80a77396a1d413d16f450d9f95cd8
// input: apps/web/app/(auth)/callback/page.tsx 5c520fe4b95ed2f55bc6ec9b171f5cdd1deab6834238931021082337e3fc26dd
// input: apps/web/app/(auth)/forgot-password/page.tsx ebf3e4b50c09d9871131b9fbdc5cddb79c0f9c73bc5775c5ce56dd08a0fa2443
// input: apps/web/app/(auth)/google/callback/page.tsx 778afef2ebe7dc574ecbccd2167821beeceafc85382cc082b3f6786d2c6b75be
// input: apps/web/app/(float)/company-float/page.tsx 1515b9021bc311a061e16918b71166f58fb35c5a26f96ee554f4c64e5f095adc
// input: apps/web/app/(float)/master-float/page.tsx db75ed5d8a949fb42faac4bbed14c257ed30bcac8ff5216a858a34b22af45872
// input: apps/web/app/(main)/a2a/page.tsx 88db18d320afb13a39caee09af8c2cc708cfbc7da62d68285dc436341cf71789
// input: apps/web/app/(main)/about/page.tsx e4da87e33fd75de0c793af97c5b89a73f0ccae6d409ad55be622611b367317be
// input: apps/web/app/(main)/account-pool/page.tsx 80bda40b8f63d046688e894157f193e345ae1a6d64e98ffc6579b78ce590037f
// input: apps/web/app/(main)/activities/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/activities/page.tsx 2b2302e13dc81c4928cdc87d7dc2e7ef671b39fe81e95e3c7d31b26ea4909212
// input: apps/web/app/(main)/admin/about-us/page.tsx e2a19d77991d8f0b5b6ec872e8ee93caae7183d748c0d2aa9e9401d0471834b3
// input: apps/web/app/(main)/admin/advertise/page.tsx 9441858655e56f815c979141a0c7580cb3e156bb5e4144cac58850d732cb3004
// input: apps/web/app/(main)/admin/agent-rules/page.tsx 9f0f97c1c691d0cc40b48136e350fc4360bf42fe143308fc8522fc914a61d0d3
// input: apps/web/app/(main)/admin/agent-task/page.tsx 7430a3c7f6f7b2a983963fc81c09bf4ed525c52b31d4f24e1e60d0e378512053
// input: apps/web/app/(main)/admin/agents/categories/page.tsx f8cae2f295dae565b10a27fc2f4f2f31f07dd9e9f023414467340b14a1b1fea4
// input: apps/web/app/(main)/admin/agents/examine/page.tsx c3a580bf3226907dfd43c764aaff55797d93a2fd8bb1b9d3d084d0df6f78bd8e
// input: apps/web/app/(main)/admin/agents/page.tsx 5f7c24d2831de50015f5d0b427b50d66ec591fb848cc498bf6d68a2689b17959
// input: apps/web/app/(main)/admin/agents/settlement/page.tsx c375be01548ae87a1cd260f4b5218dc83c79efc1cf8041b71d6f5022a0bb3ae9
// input: apps/web/app/(main)/admin/agreements/page.tsx 6f2b33fa7f02d6378fa085ca6fc9c5745184b1caa184c0a5b404fdb5c2e01696
// input: apps/web/app/(main)/admin/ai-cost/page.tsx 5ad439b92b85e9e7e4198cd5be19a4e8e632f4fe7c879e28161bae5b10afbe2c
// input: apps/web/app/(main)/admin/ai-feed/page.tsx 4a3a04d1efb10c6125bcdc9bf60ee7aaf03d443b165e5357a24151e146d34865
// input: apps/web/app/(main)/admin/ai-gc/page.tsx 0c6aa339e14ac66db0744dc797e83bbbd0f7b31f024e33cd22f2daa8d59ef0e8
// input: apps/web/app/(main)/admin/ai-metrics/page.tsx a842ec853ffa4d01313ae3d0669144da2daff85eecb8616ff0d274c5df525032
// input: apps/web/app/(main)/admin/ai-models/page.tsx 0a555c763788b5512f52202751b12f8ff80a074024db49f7d3a3eb25d056834d
// input: apps/web/app/(main)/admin/ai-pricing/page.tsx 2c3a22360c276bb96f25908bffc1757294731a5a1afb4d9f7ab747525b4b3d6b
// input: apps/web/app/(main)/admin/ai-skills/page.tsx f7ecefd78d6ced58516553afe7995db1a76223756e45934c7162dae96ce8a79c
// input: apps/web/app/(main)/admin/ai-world/sites/page.tsx 4418afa91ae7d117b88f3fb4b2846a5215fe2648c6309a42353122cd9c37bdd7
// input: apps/web/app/(main)/admin/announcements/page.tsx 32dab6ec13d951b763e3b41fddfb10b1c37ba32e3fe498482c3cd61b1448470f
// input: apps/web/app/(main)/admin/api-debug/page.tsx 7e51b82736bc3370cbef185ffdb85b73ad55fa2306c1bd6c9b754ac920bb4a23
// input: apps/web/app/(main)/admin/api-groups/page.tsx be8c5ae83a35e80ad7869fc02044d2efc3914dac2ca5e6ba086b3dafd40e6972
// input: apps/web/app/(main)/admin/api-logs/page.tsx 5d1401a8c5a35233f396965956c8f4f7227ea67dfd1d331107ed2a83dbc255af
// input: apps/web/app/(main)/admin/api-platform/apps/page.tsx 9f73c43dedc59b957081224eb2487176e9cf91f7bd7e1dd1348a504744895f6b
// input: apps/web/app/(main)/admin/api-platform/billing/page.tsx f6b9eb1b0cf1f1f03571402eb60a4fa5e33fcd3c68be46a82b54dad7265fb41e
// input: apps/web/app/(main)/admin/api-platform/packages/page.tsx 9044d6e0c04777622fd0d7210cfdf263d465dd3eb709e8304291ccf2d1079bec
// input: apps/web/app/(main)/admin/api-platform/usage/page.tsx 6451f6c20421d64ff8db33685b68b766d0e6ba63640478372cd87f5ee4d5ae90
// input: apps/web/app/(main)/admin/api-usage/page.tsx ea038dab7c47b9917d36c473b8d6c72f4b76723659dd4df40bbf48b537608b62
// input: apps/web/app/(main)/admin/articles/page.tsx e1493aba1f2bc841eea5d3b355ae69dcf41b8a00ba000091670e1100f7468842
// input: apps/web/app/(main)/admin/asks/page.tsx 1be92f641cc7eaf8287fd51ea0732d4d1defab896e5402bafbf786d629e6c5fc
// input: apps/web/app/(main)/admin/auth-accounts/page.tsx 0d886106ab1f626e2811852424aaaeda7605e4f0c2373573f550dbdd4e2c1da7
// input: apps/web/app/(main)/admin/auth-dept/page.tsx c9048ded53514cec2b0424c48f9cef77ef7ada1c768d7de643879d0008ae45ef
// input: apps/web/app/(main)/admin/auth-find-info/page.tsx 037cc22d33d524caa36e59a2526cea1cefbf86cc9d70887a953aac72a86294d6
// input: apps/web/app/(main)/admin/auth-role/page.tsx 55a0226fc98316355db9fc2b482aa8d70a1649527c3dc71fa2d629159bb84013
// input: apps/web/app/(main)/admin/auth-user-vip/page.tsx f79058c9836f96843becb96fcbeb994e10439fc0046048e749c56c43c551a6e1
// input: apps/web/app/(main)/admin/auth-veri-codes/page.tsx e2da4a36469f81eb6ad949cc9f0cf980f61ab6e60bd31a13ff39298a3d69381d
// input: apps/web/app/(main)/admin/backend-health/page.tsx 477ccdeb54f47e641d6c5da1e7fdcc9f01c3b6386e2885f022a725f0fa2b623b
// input: apps/web/app/(main)/admin/backup-jobs/page.tsx 5ca7f70fc8ad6c068c6087a58980caf5508948ef2f0db6d40b93b808bacff34c
// input: apps/web/app/(main)/admin/behavior-analytics/page.tsx 968bcedfd3594bbd15becc2d2c249a570abc26edf3ab14042fd05a22238e4ea9
// input: apps/web/app/(main)/admin/behavior/page.tsx 698555bc3cb29800ab5cba3650029580dca704421f590cbcdfbe2a0cf013f90c
// input: apps/web/app/(main)/admin/bi-dashboard/page.tsx 5a33d91b1e6939b9df22987b3f034d604f9ea8a70d51dbd92fdeab71d67bcbae
// input: apps/web/app/(main)/admin/carousel/page.tsx 6bd992ff8533550a2ea76306b06b68441949bde164b87b74e254a6b71546c9a0
// input: apps/web/app/(main)/admin/channel-quota/page.tsx 24a3032400da181652e0e4dcf9b09a31760ab809d89efc2a5459e95d7b2a269b
// input: apps/web/app/(main)/admin/circles/dynamics/page.tsx f69ee4f3c0dc1e760602e6376d61d838bf1c202db1047d88ff15c68819a8bf41
// input: apps/web/app/(main)/admin/circles/page.tsx 5fb19fbdffd7328d593e958f22582c190c0d6fa39d8a1a842e2ef3c07976eed5
// input: apps/web/app/(main)/admin/comment-logs/page.tsx 172e41caded8926cb9bfe4fdfcd8cab753bd11a569aac7e169559998fa457449
// input: apps/web/app/(main)/admin/comments/page.tsx 712f3fe9c541e36441dcac702df8b71690107930ec9d08c9f82001df03f90963
// input: apps/web/app/(main)/admin/configs/page.tsx c7d25e9dc2446070a3d8fddfd6d39002df7d4dc741743c38100a5846babcd7d3
// input: apps/web/app/(main)/admin/contact/page.tsx f7f6f7ac07c06e07614432aa1ebf6d4c1bca1cc755c36a1e11d194734553b998
// input: apps/web/app/(main)/admin/crew/[id]/page.tsx f82e73834a671e4ffed1452e0c58fe5291cd024508158fef098dd783428cdcf3
// input: apps/web/app/(main)/admin/crew/page.tsx cb4962749f63ecaacc794a8ef73336a1499db271f8229c64514d926fa23c131a
// input: apps/web/app/(main)/admin/customer-service/page.tsx a19b774a79ca6a41afa0cb964ea03b853da01c48cbcfa24b34aa053764a40dc3
// input: apps/web/app/(main)/admin/database-optimization/page.tsx bf2c878bb4c88b1ac60c47c453510fce41f9e59508a9bcc58e84124e9ecd20e2
// input: apps/web/app/(main)/admin/demand-audit/[id]/page.tsx f82e73834a671e4ffed1452e0c58fe5291cd024508158fef098dd783428cdcf3
// input: apps/web/app/(main)/admin/demand-audit/page.tsx 76b43f169972a9b4ec4c7bf3554158b3f49093de959a8304fc870e51cfb481b7
// input: apps/web/app/(main)/admin/demand-square/[id]/page.tsx c7a7b4dba7bab933d016f4e314f508497ba399a8cf74771b6e130db9c287d00c
// input: apps/web/app/(main)/admin/demand-square/page.tsx 38987448ac411ef96888712a04a16d858bdc3c2fcf9b62073921db3e81c1ba0e
// input: apps/web/app/(main)/admin/deploy-diagnosis/page.tsx 2790cddffc1cffdaf32bf153dc2ec2ab60a91129eb744a9e5a9da15a5d159144
// input: apps/web/app/(main)/admin/developer-link/page.tsx d36ad8ce204b5e3ea74735da786b500b1d158a1fb0e397a743244cdef8b04ab2
// input: apps/web/app/(main)/admin/developer/page.tsx 4816fbd9df306dfba921c6163473a413f470039f0207bb4eb2b9e5f59457ce49
// input: apps/web/app/(main)/admin/dict/page.tsx 9ed4e4f9c2d14e402c1f682d71e03e81f0faa8aa30139c9bb14c4985a0a68408
// input: apps/web/app/(main)/admin/distribution/orders/page.tsx c78ef0adc1cdc383b487d9d2e3e515724b3f02c2461b51b6f1e3e2400dd85fc5
// input: apps/web/app/(main)/admin/distribution/page.tsx 52630d77c626c7c579661e684d023060bdfd2eb23f4ecd4ebfb47c2251b4dbec
// input: apps/web/app/(main)/admin/distribution/rules/page.tsx a0b5b630a4cf8a1c51ac9f39f1a5183b290a4d9d38528bb0dae6c7e882c2a1fa
// input: apps/web/app/(main)/admin/distribution/settlements/page.tsx 551027b0e0bb4c9a39457bf4f0e4d35c3fa7f0538f756ea3d3805c81ff43ee5c
// input: apps/web/app/(main)/admin/distribution/withdrawals/page.tsx ded3dd0079b5ca020ee71492cf4f1c2747ee66f9e7b2439f42d3bd6f6c7e2a76
// input: apps/web/app/(main)/admin/docs/page.tsx d0fde694100c868e34889c58dcbd3e2ae9bbedd7fc6ac7dc4d70ab748625a79f
// input: apps/web/app/(main)/admin/downloads/page.tsx 2398c926de8f4d277f47a4db45614dc1bbdd514ea5c0ed48a516e073fe0ece47
// input: apps/web/app/(main)/admin/edu-settings/page.tsx 9c47a96a9d4ef190ad010c66c58b47ee7f4539dea2030474704dffac8c9f4dd9
// input: apps/web/app/(main)/admin/edu/answer/card/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/answer/online/page.tsx e4c0b1c97543c6aaca2cd4c51a8a8553bb3510f9a6f19d491ddc559bb9f87c38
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
// input: apps/web/app/(main)/admin/edu/exam/papers-random/page.tsx 9af887a5308c71ed392f74db1474f25da5798cdce68cc8810b876fc80a00b668
// input: apps/web/app/(main)/admin/edu/exam/papers-template/page.tsx 6b0f938a278b5f247dfcd6da27de746cf1e4e70c148c6840d896fb4f63f6c23e
// input: apps/web/app/(main)/admin/edu/exam/questions/[type]/page.tsx c5c8fa3d65e42ebb2952ae0b71ed59094fddb8a0c1210b97265dd7022896c787
// input: apps/web/app/(main)/admin/edu/exam/questions/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/exam/ranking/page.tsx d8dc579a90f3b2f981e5764a2b46a414b4fdf3ede4bcfe8c09200d66f68188f0
// input: apps/web/app/(main)/admin/edu/exam/records/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/finance/invoices/page.tsx 34cdb8246637ac26bb5c97a046d3d33fb828e5872aaf27d964d2426e95b61eaa
// input: apps/web/app/(main)/admin/edu/finance/page.tsx a14fe75401cb2a2c96d8a24a0cc497b4e632c1dac55f1f081d8b956e566c47ef
// input: apps/web/app/(main)/admin/edu/finance/statistics/page.tsx 6d3417f3bd98c7a43830916b4d51d4d84d698916af102132c262397c37879b45
// input: apps/web/app/(main)/admin/edu/learn/community/page.tsx 1e63c2a67f5f7cc46adbb36e7520f9071d4f96d3dd86772abc5ddd6111b20494
// input: apps/web/app/(main)/admin/edu/learn/homework/page.tsx 1659956f4f318c13daf7ff61fc61d3d02736c384d56c4ef182cac3acc3a3816a
// input: apps/web/app/(main)/admin/edu/learn/live/page.tsx 62d6bc74c8243c792920eefa396d59250b616008aac940ec9b95645d55fbec2c
// input: apps/web/app/(main)/admin/edu/learn/maps/page.tsx cdcd577b7af30c86b90a0d2ead1f5870487091ececbd28aa221ec41e10480c8e
// input: apps/web/app/(main)/admin/edu/learn/materials/page.tsx 2c863949333a1fbdd4da8c24750e15dc2addeedb23c4433709168e9157f095a6
// input: apps/web/app/(main)/admin/edu/learn/page.tsx d3bace63d84784be86a2044004a40fd624cd24bc0fcab130892484405f4da0de
// input: apps/web/app/(main)/admin/edu/learn/plan/page.tsx 261bdd3045dfab4669998af4ef6d0fac815d6f907c97a791034816c9ee10563e
// input: apps/web/app/(main)/admin/edu/learn/recorded/page.tsx f96e193217b74e6107b0d9e4de1872bb4b0a661690808a0657bbce3068786762
// input: apps/web/app/(main)/admin/edu/learn/records/page.tsx 917e776ad67b3365864dd25764ee29bca676eb0c76825ce1ebf8dfe8f8a1c684
// input: apps/web/app/(main)/admin/edu/learn/remind/page.tsx 05a87cc39ba833e84942d135716e88c34bf032560df2efadb469eb061bd69ac5
// input: apps/web/app/(main)/admin/edu/learn/signup-batch/page.tsx fe1e4f7f2e84a7672c2ddc8abeafbcbc936dafdaa721c35fc38f4e29b0aa7394
// input: apps/web/app/(main)/admin/edu/learn/signup-batchlesson/page.tsx ecad0ea9001092716493dea74a0f830a3ae5bee40132862a322aec05104e657a
// input: apps/web/app/(main)/admin/edu/learn/topics/page.tsx 6d230468501ede4be33d760f816e93117cec126554875a113dabb54aedfbda35
// input: apps/web/app/(main)/admin/edu/organization/page.tsx 0bcd8083a5572d5daa85e2423138cf592e7e735ce50c4f53298f08e557022509
// input: apps/web/app/(main)/admin/edu/page.tsx 2290b7d68996c10848688d6912b59897cc372f3c19828563287736b379dc4a9e
// input: apps/web/app/(main)/admin/edu/platform/page.tsx 16c6d23908205e7c996d6f5aa193c486d81caf4a76f2edaf1679b174d5882968
// input: apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx 33e5b5228b35800c05940b4606ba1836c4cd9f9dc497bf377a9b1a9be4eccb5f
// input: apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx 3889d81115ddd4a37dfdea75efb97a85f82818c68947eabcdf1ffd1f3114cffb
// input: apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx 4e81135798f0ec12d299577aeae38ca82049253b651b5631e3aaba44284b6f10
// input: apps/web/app/(main)/admin/edu/reports/signup/page.tsx 96173e238d64e887fae7e8ec8c94fa92473d500f6ffa47c772cec176e84eb83d
// input: apps/web/app/(main)/admin/edu/student/detail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/student/levels/page.tsx 8d825db45df7758a97b40ad03c119db692ca6b7e15dfd8143e799f3e8a334926
// input: apps/web/app/(main)/admin/edu/student/page.tsx 4e1cef2fd65c5afc6161ab420fd2da883bc7454915236976d9fff59b1277624a
// input: apps/web/app/(main)/admin/edu/teacher/detail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/teacher/page.tsx 83e0321a7bacb7aca375fa7593372f41ec02d27f4be192e89382b582aa57cd8b
// input: apps/web/app/(main)/admin/edu/teacher/review/page.tsx 5b0329b7cdb8c09ae9e2a70869974ae7ff9925ff5d3d44331ed9cbfc7515a09f
// input: apps/web/app/(main)/admin/edu/user-platform/page.tsx 8816a0051709bc6db945df75a808271c3cf1559fcc580abef294580f6ab1a46c
// input: apps/web/app/(main)/admin/edu/zhs-identity/page.tsx ab66d5c2f61eba3708c893607ed2178657d44563838ddc69e64f65bf9d48eed3
// input: apps/web/app/(main)/admin/error-dashboard/page.tsx ea4eabf201be0c4370b1bbd2cd2d84abc21ac27a799219a5583b51a5d9b3268f
// input: apps/web/app/(main)/admin/event-bus-monitor/page.tsx 6f801359c800f03d7f9b2cdac51892ba167b82b9f411559f196b7e6076e32a82
// input: apps/web/app/(main)/admin/events/page.tsx 2742f0c93b29213e9c43ac795cd9d01458ebebbcfdc3aeb37589fb38f6d90527
// input: apps/web/app/(main)/admin/exam-marking/page.tsx 712f863b15e605eb30bb40a126ec894fac22ce6df0b294de097a7f0f005f22c7
// input: apps/web/app/(main)/admin/exchange-rates/page.tsx ac8762c0ba4a408406d6f8b9544fbed4e1da1555e1d6069c417ac1e9f56afd12
// input: apps/web/app/(main)/admin/feedbacks/page.tsx d3ef5193c4ab78df841a2f637669715294fcbf734561b76d367fa68b178ed91f
// input: apps/web/app/(main)/admin/fin-accounting/page.tsx c2e8bd576d0658fc2163c6a8b6e5ffa7ec8ead72f8613aabf05baa65a4bcb9a3
// input: apps/web/app/(main)/admin/gen-apps/reports/page.tsx e9effe0bd9b227ed2171e0425f14cddbb27bde3845e5286014f7c219391dfb99
// input: apps/web/app/(main)/admin/gen-ui/ai/page.tsx 888204dd888f8f6ed7b1e126304e2a95d2b8b6bd47f5c76abf55bc771c626f24
// input: apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx 481e89a0e63b9cc0f24281fc2182932c446af82c651bf255a7a0c2e03f0f0165
// input: apps/web/app/(main)/admin/gen-ui/drift/page.tsx 12bdc02dcb407ff9b48ae1b254221a6adca6071e17a00a6b361d67079959e9de
// input: apps/web/app/(main)/admin/gen-ui/page.tsx 7e03843521817de7482df8f44cbb9e081e861ac63b456f132fc9c1596eacd340
// input: apps/web/app/(main)/admin/gen-ui/preview/page.tsx e86d8746e2cfaa7fb89cf88892d28bcfdf2723418586949e8ea000854040c99c
// input: apps/web/app/(main)/admin/gen/[specId]/page.tsx 53c7dc6676b26159a24f89742e1085ee7e1f5eb4a42bc3065df8523c03bb64ca
// input: apps/web/app/(main)/admin/github-app/page.tsx b9cfb649f81d58696f977f78afee64c4f06507346a9b06886134e291e2570d0f
// input: apps/web/app/(main)/admin/gray-release/page.tsx 082143e88bf6929bebd057887a1921a292b47a2a201ef1adc7424aa0a461cd8f
// input: apps/web/app/(main)/admin/help/page.tsx 6355809b60167e903124855dfad930912fc86c3f224ca3ffded662a40c5c91c1
// input: apps/web/app/(main)/admin/home-schema/page.tsx 3a69e18acec9386afac3f8b0a90d53bc4a5ac05b654e078b518776cdb1a5c8cd
// input: apps/web/app/(main)/admin/hr-approval/page.tsx 766ffdb4dc1e8a05d427cb5d2bf5ef556d02dc3e6dcb73a01ec42b43107e85e8
// input: apps/web/app/(main)/admin/hr-attendance/page.tsx 3b28aa5dc543af31846a0a41f0a67c1a3ce2be3d3f45639a7e036007e88ddebe
// input: apps/web/app/(main)/admin/hr-data/page.tsx 9337b99e986bc6fa27d93cd84a74a422602031f83c406947bc1ee4671cb0724a
// input: apps/web/app/(main)/admin/hr-lifecycle/page.tsx c54f8b4a014a688eaf4e85a0bd9633ff76b66dd5b069a129db40834692777b75
// input: apps/web/app/(main)/admin/i18n-dashboard/compare/page.tsx b154d29417724de5494d4d3d0e9129564ca5eac1c35fe8cc0c6323d2eb83029a
// input: apps/web/app/(main)/admin/i18n-dashboard/missing/page.tsx e9cbea87cace67a90ba35d1978b5e6cad100f9fa878e37f8c178dd7f18e5dc48
// input: apps/web/app/(main)/admin/i18n-dashboard/page.tsx 4cbe0d40269d8e9adcc74fbf59e6b2baa8b4bd8a447ed3d215a33ec10a65fd62
// input: apps/web/app/(main)/admin/identity-proportion/page.tsx 55a736c7e6f1172b6028455881191da6aabe42357ea1438e320a2633c77f6600
// input: apps/web/app/(main)/admin/im-channels/page.tsx 186fbc488dcad0bab1a1ad4b7c7ea52355a0dc43c16e5089c65ac6058a17f467
// input: apps/web/app/(main)/admin/integrations/page.tsx 9b1cf289f15de6094db2780e0ab72231f3771270b0c4a56302669453840c581e
// input: apps/web/app/(main)/admin/invoices/applications/page.tsx b8ab2545157cdce680a2022c81f35b8c48067c9a182055b2422c8be50655518e
// input: apps/web/app/(main)/admin/invoices/titles/page.tsx f29febc234918e8bc398637681cd820ef393e78cad532fea4e39ba2ca846586d
// input: apps/web/app/(main)/admin/knowledge-rag/page.tsx 1eef38eae2cf1802250561f08088dab736afc5e09820806c69e3a6d668c63670
// input: apps/web/app/(main)/admin/live/categories/page.tsx 79a1cc0d600581d79efe1e5eae26dda54b56022bb74b0c14a35dc2d30e72a892
// input: apps/web/app/(main)/admin/live/lecturers/page.tsx 009674ee0c54e177ddeb926c5e8bf68b42d68bdfb9b0c3485f1a015487d0da78
// input: apps/web/app/(main)/admin/live/page.tsx 2b1ae3cedd61bd2a412d7679ce682db34bd4a858e6e952dc59664b84e98b86dd
// input: apps/web/app/(main)/admin/logs/page.tsx 4da0ff506f2f960461d01a2168ac654b2c8c0674f7aebfd149508f87a930530c
// input: apps/web/app/(main)/admin/lottery/page.tsx d9a9883eeb62da65fea8cd7d8f523df0f176554a21e42314e20bf957df2fc096
// input: apps/web/app/(main)/admin/member-groups/page.tsx 4a2f23ac3b4ce383a42a123b06daa17671a87bbe18601888554b7663a984a570
// input: apps/web/app/(main)/admin/member/blacklist/page.tsx 282cf35955d015af5b918034febc1e7a316f84b647df20ad6e6a68d9d0d887ba
// input: apps/web/app/(main)/admin/member/companies/page.tsx af27e3359e8f36d7557cea171abb5efe6e496654a39e680212e48b2c6ae2dfe0
// input: apps/web/app/(main)/admin/member/company-types/page.tsx 8735f673be2045ebaf2b408f7e350d67018c40f48decae729d2d0e6931509836
// input: apps/web/app/(main)/admin/member/departments/page.tsx ba7af1a4959cd340c1e50a4b89a0e8daead913c63134be412a1b0e4bb8c76b64
// input: apps/web/app/(main)/admin/member/logs/page.tsx d9e98e116a49b40ceef0212dc863f7432af179d6ed6df41354bc6530d77ff422
// input: apps/web/app/(main)/admin/member/unaudited/page.tsx 01fd3c79870f856604ccda9a6c69923bae80fdacc32d564df53d65762453c975
// input: apps/web/app/(main)/admin/members/levels/page.tsx 51501b24752fd426c511f040db159db1f32b956e0dd85da372e2c98177ea33da
// input: apps/web/app/(main)/admin/members/page.tsx 0cd73be6610fd3565dcdc2b2b0489b381cdf763f3bbd6c8d76476fd7c5c164e0
// input: apps/web/app/(main)/admin/menu-permission/page.tsx bc8b14d2d5a46f4cc9da1e9cef29da87dfc047dd2335a5aa236439c22071e538
// input: apps/web/app/(main)/admin/menu/page.tsx 4bec2f8ceb5d3964b47a0d93835445d87be1ed1b0b17774fe6e830616a9af53a
// input: apps/web/app/(main)/admin/message-overview/page.tsx 03ee6e8e8f48a3f1ac50be7a194c7ece961fe47818c01009b3d3b72979e4af94
// input: apps/web/app/(main)/admin/meta-learner/page.tsx 17dc79aab14b65bb7a2eed524480b0649394184b9b8620623e00ca549e562427
// input: apps/web/app/(main)/admin/mobile-adapter/page.tsx 682d2c4428679fc3ff150fa980bbaf6c8727586524718c3e98dbd594909ffc9d
// input: apps/web/app/(main)/admin/model-pricing-console/page.tsx fdd055b16a877735c1cb26443d755177c3cde06c9d42c257f2d4cffaa16388e6
// input: apps/web/app/(main)/admin/model-pricing/page.tsx cef0bf15ff3a522f40c7812e218302ab260b56dcd57a126ab2a38a6bb996a50d
// input: apps/web/app/(main)/admin/monetization/page.tsx 9f63a6bf6fe44b1b52876736789aed11628858265688c33aef1a79978229d524
// input: apps/web/app/(main)/admin/monitor/alerts/page.tsx 832f09566dd28eed0e47551521ab95b44a2ce95916b94a1e12838e40fa05f63e
// input: apps/web/app/(main)/admin/monitor/dashboard/page.tsx 8f85bf3e51ceffddef2fe4b35bd2e502b4a5c1fdf5bd1edbb35891de2adfb9ec
// input: apps/web/app/(main)/admin/monitor/funnel/page.tsx 8456398dea577f8deb2d134354307dab842d5b04edd14864865ec446f6fd598c
// input: apps/web/app/(main)/admin/monitor/panels/page.tsx 47922250944d3d3a43bffa1b6ce3edf88ef4e684cf10d06d0ad980b33420b140
// input: apps/web/app/(main)/admin/news/categories/page.tsx 1d75475391850a660290ffd021ad2a140f4c84a6418ef73a9a9039d5c698e26a
// input: apps/web/app/(main)/admin/news/page.tsx bf81f36bd8fcfd2f3a2f63463fe2dc4826cfce3cdeed70d6e8fef078ad4a8b52
// input: apps/web/app/(main)/admin/notification-channels/page.tsx cba125dc58a821889d63fed9aea7f039ace8115594a9f4a6533a6e6fa13a9dd4
// input: apps/web/app/(main)/admin/notification-dispatch/page.tsx 031e75e7eff4e90844d4fd039bfb75dcba0fb67a04d8081a8a95440a9ef3b0e9
// input: apps/web/app/(main)/admin/notification-logs/page.tsx 8c2bcd035cb90a03d79e805281c1252d6b12e6dc19810b32c720efdf9793cde0
// input: apps/web/app/(main)/admin/notification-preferences/page.tsx 6583d039b3cac8bc779d317fb46621f7e96d41984f48ee1c5378bf3232fbf223
// input: apps/web/app/(main)/admin/oauth-audit-dashboard/page.tsx 0f1f5435943415851b965bd751befcc36533b434a93b97e0a060b63c58e62cf3
// input: apps/web/app/(main)/admin/oauth/apps/page.tsx cc749a57cddc6e3ae2544c0d00f4770c4347ef8bdac3258733c819bf386e139d
// input: apps/web/app/(main)/admin/oauth/audit/page.tsx 844fe34d73ea8be7f0e3a08955041ca354967c247ead49b8a99664ff550fd88f
// input: apps/web/app/(main)/admin/oauth/tokens/page.tsx 66de8ea76813796380ede149de7d3d2769067e941875d045906210869cc2577f
// input: apps/web/app/(main)/admin/online-users/page.tsx d94708278047fe9801f8497f6906df0db2297815aa0d79d0c2d40804b8225d8e
// input: apps/web/app/(main)/admin/orders/page.tsx 3f51b70219e198cd6479b426c2a1214b6559da5c1c3dfdf62b30ac0ce523e56d
// input: apps/web/app/(main)/admin/org-governance/page.tsx 963895a9fba3fe67a68df43bdc09e33f08d61e5462f1a3402185c5df89a68312
// input: apps/web/app/(main)/admin/oss-config/page.tsx e0716963c36ec59f5367d1094d4d393eeca8b86b675a1a996cba7380ed08b71d
// input: apps/web/app/(main)/admin/oss/files/page.tsx ab46333334265fbc598f9988021fd74f59a08fa45d43bf2de3d6f1f3f35c87ef
// input: apps/web/app/(main)/admin/oss/page.tsx 58b73d86351998edfc6ac9f30d4d773bf958e7f0ba91042217f57b9ea8dc1084
// input: apps/web/app/(main)/admin/page.tsx b4597a7bfefb972cd43bd07297b4319df25526c83de079132df0695ade9a707d
// input: apps/web/app/(main)/admin/performance-dashboard/page.tsx 876980cce43ad329503208a65c477b3372aa99572ed15c77fa17ae1c45a0ed27
// input: apps/web/app/(main)/admin/permissions/page.tsx 98ccb07b3b1208dde796d9edba7853a45b9444a6ef0b456229d96324ce4fbc70
// input: apps/web/app/(main)/admin/plugins-stats/page.tsx 24323d2a5bac8e665dd14b56cbf19cfd39cdc49a528cbc1d80a7d4398af925f3
// input: apps/web/app/(main)/admin/point/page.tsx d23d2e2ca54bd28adab8fd8f0421197ec96ccc5acf121526e449610ecc56ab58
// input: apps/web/app/(main)/admin/point/records/page.tsx 1411c6eddc2146497cdcbb0fc5f8b44f380cc666b2f36a909c8e73bbb55311e3
// input: apps/web/app/(main)/admin/point/rules/page.tsx e0ac619f861026e8cdeff1d3f84669e7e6562f9817d69b98963f14cab4a4b809
// input: apps/web/app/(main)/admin/points-mall/page.tsx 570d51fd3f4573f1b76d67c8706aae5465f4b9a8b8e3da2e610265c081043eab
// input: apps/web/app/(main)/admin/post/page.tsx 9f7a4542a3fb24f9ce0bf1f1eb870d72320a46ba6899653d4442fb45fdce8b24
// input: apps/web/app/(main)/admin/private-letters/page.tsx d2cd01f885861e0edd0790f4b4aea0db3e79019206546eb1bde35e8b29afa46c
// input: apps/web/app/(main)/admin/product-identity/page.tsx 09e52bc20ea798a9206fd30486a1a6a89f24847f8f7e6b361520421c32788b98
// input: apps/web/app/(main)/admin/projects/page.tsx fab7c60baf3d0dce0ae7b4840ca7ee949c69a82c79501fcbe8d2f0c0fadfdeaf
// input: apps/web/app/(main)/admin/promotion-rule/page.tsx fd31c6aa70dd31be0e774a96f3ab4a3fbdb4a98473d88ae05783a1d778ca14da
// input: apps/web/app/(main)/admin/providers-health/page.tsx 4d9e7e89c54616ef3ed26d1b7b0c33754ca50a6f143fff632f9bf1a434cc9d7d
// input: apps/web/app/(main)/admin/realname-audit/page.tsx ca06f23d996514f149b05e9a18f84d6c62474f1ed1da6c315af374d88e845e3a
// input: apps/web/app/(main)/admin/recommendation-config/page.tsx 8de59fe4c7dd1ff03140914423c291b6b35e2434824c05472cd15e6df5ad8aeb
// input: apps/web/app/(main)/admin/redis-monitor/page.tsx ef9187a78bfc49f0505d7093c5ca9b290966662699e259b647637ccf301bf8f6
// input: apps/web/app/(main)/admin/refund/[id]/page.tsx f82e73834a671e4ffed1452e0c58fe5291cd024508158fef098dd783428cdcf3
// input: apps/web/app/(main)/admin/refund/page.tsx 6ef8b1384ca401e540a20eb0607e45386dba653255324d61d7f328cf1c6f1061
// input: apps/web/app/(main)/admin/relay-param-ops/page.tsx 78d5421626f7afd1a0c6dd5cc53096dc67d5a9a8289e6caac2927283779520b5
// input: apps/web/app/(main)/admin/relay/account-pool/page.tsx 84dc2c4fc34fdda627302bfe667469d4940a33b11007cf01505b24035b83f66f
// input: apps/web/app/(main)/admin/relay/alert-rules/page.tsx ed1da1c6f690cf18a106c5588705e13c84942964bc74afb5cb1d9ed0a65d882b
// input: apps/web/app/(main)/admin/relay/auth-sessions/page.tsx 5968adf98946f0e15bf70ce1db7c759fb850141dd321a394e2fe64052d5f6275
// input: apps/web/app/(main)/admin/relay/capacity/page.tsx 5d225cd8fec15f9018d91b3782a966cba44d47542ff6d3a9ceaf3722a107afed
// input: apps/web/app/(main)/admin/relay/channels/page.tsx d644aa3356ef1373c6aa41df69809c0e7b6a87b4bde622aca8b0053af297e67d
// input: apps/web/app/(main)/admin/relay/data-management/page.tsx 865676b3cd626ee0e25206d49af55966147ce47668bfe9df0706a6299c15635c
// input: apps/web/app/(main)/admin/relay/discovery/page.tsx 1a74f7f622212d6b25d397b6cac3fd142ff702c2f9805533064f2df8f7bca06f
// input: apps/web/app/(main)/admin/relay/enterprise/page.tsx ba3c4a57afbd1cbccd4b5e4fd4a2451a33975e54ad9942cc0d768e7ab13a0885
// input: apps/web/app/(main)/admin/relay/error-rules/page.tsx 82e1774c09c23353b6ec983b9dd0dd62c021e5b472aaa821df4f38b94439c93e
// input: apps/web/app/(main)/admin/relay/insights/page.tsx ecad86139ae28c42d111d9e0de65710bf3dd3b6a72d1228d9fc734de60aff06a
// input: apps/web/app/(main)/admin/relay/key-pool/page.tsx 1da30a3b749505a398daffdcd8d794aebfbda8663702bcc058653828bf6b124b
// input: apps/web/app/(main)/admin/relay/key-scheduling/page.tsx a975de064221ba5dd0664822ebfc3243217f42b551c9a9cca6a96461cab68a9f
// input: apps/web/app/(main)/admin/relay/logs/page.tsx 3921cab49f2ef691c3426c819cd96f560b9b5ef2024f1bf9491afee4764c36b5
// input: apps/web/app/(main)/admin/relay/models/page.tsx 026aa1ce59c848ff77ce68844a7478a92280ee0fbb77b343692e7fb41827661d
// input: apps/web/app/(main)/admin/relay/overview/page.tsx 856eb248b38d60c2e03bc5661ef4a6c05be2c8405bcbf9fce67ab765c003a52e
// input: apps/web/app/(main)/admin/relay/page.tsx d95ad751e040b4407eff8ccdce755f97739b17bdef5e88edb76573710b1aefc7
// input: apps/web/app/(main)/admin/relay/peak-pricing/page.tsx a4a30151a80bbfb2a2c5ecee1b4951cb55e43e4f7df834a32fd69d3000febd81
// input: apps/web/app/(main)/admin/relay/plugins/page.tsx ee53f5a2901663ffed493191f65f4156657fe21f45fb866e70ce7378f709701c
// input: apps/web/app/(main)/admin/relay/prompt-audit/page.tsx 1691ad66acb5b05849e4d19299c765a11f7cd06bfb395d4f4e57e9c86b3dd63f
// input: apps/web/app/(main)/admin/relay/tasks/page.tsx b07fba84264ac2df7fd05b5a72f1aecf8d8b45f2d92fbd927e4795014ac0cf64
// input: apps/web/app/(main)/admin/relay/user-attributes/page.tsx 392d2384902dda938e8dee71881b8ad78cccd710da7ca3db63b11a2e0f6d419b
// input: apps/web/app/(main)/admin/resources/categories/page.tsx 5af796cf40f01c11940a753a905928e27857f80e742a562ebeba8bea6a6c9f79
// input: apps/web/app/(main)/admin/resources/page.tsx b455032a36c53d3c4699bf02a5080c3c0b4c91a7101b0184508c9a8402d47897
// input: apps/web/app/(main)/admin/resources/product-categories/page.tsx 73972fa277ab82d5d2970061e4aa4b94f3dd2b5d2920f86a13e63dcbc0d269a5
// input: apps/web/app/(main)/admin/resources/products/page.tsx 4065252b8ed5ccb056c565ab5f42930efcdf2c664b9b1ec15e8718024fe61b40
// input: apps/web/app/(main)/admin/resources/tags/page.tsx 1080db23c6e4dadc47ca26db3be46c54ba4fd60cf119501dfd21ab3674aefcd1
// input: apps/web/app/(main)/admin/revenue-stat/page.tsx edede448825101c23360e86b3f2f45804be07f9a3284b4aa2322ef8ff64b93d4
// input: apps/web/app/(main)/admin/roles/auth-user/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/roles/page.tsx ced58c0003343d4d614bce73736712f709e6a51d94c537d0433775f3e7a7a133
// input: apps/web/app/(main)/admin/roles/select-user/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/saas/[slug]/backups/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/admin/saas/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/admin/saas/certificates/page.tsx db4560ebe8282e966df429679ac5a909738fbb4ccef16baee8c1f9e627f62d70
// input: apps/web/app/(main)/admin/saas/metrics/page.tsx 11919cb8d810009b674f36f003ec06160e5caf3617d754fa269fed7a229f80cf
// input: apps/web/app/(main)/admin/saas/page.tsx 1388da043c1c8f4d6298df2395d2129c36e471b8b32c7e2e5da020f75feeeeab
// input: apps/web/app/(main)/admin/schedule/logs/page.tsx 5a6a124edbac35901f6ce11d49cef26f9131c06e2b46c908d6c95b73742cae4d
// input: apps/web/app/(main)/admin/schedule/page.tsx c85d386eea2a182ed5abdb182c03a7779291651c469c253319379ad2087bb621
// input: apps/web/app/(main)/admin/search-hot-words/page.tsx 7db7713a4616145cc0faf29c3157ed2c62cbdecc60d9ce932768933f95cf1fc5
// input: apps/web/app/(main)/admin/security/anomalies/page.tsx ab129d053eebd2754eb8ba8fb94b149259030869e67931b0f428f7d11d558daa
// input: apps/web/app/(main)/admin/security/ip-reputation/page.tsx 90a28f4f466b975fd55b1edfaad25961df11039c172da8e8108ac99c469b31ed
// input: apps/web/app/(main)/admin/security/threat-dashboard/page.tsx 0fa26d70ff1ec5438c269b1c8273c941c409c3e1ce8254a2dfa4caa7dbafc9c6
// input: apps/web/app/(main)/admin/sensitive-word/page.tsx 80f24dc80f7998a85611280b775e3f13d31890608f3d7ecce21b471415993bfa
// input: apps/web/app/(main)/admin/server-recovery/page.tsx bf572d37369f85b8ad508c539af70f0d2b31c7d45f07b0fad332f5a0c98edee7
// input: apps/web/app/(main)/admin/shop/funds/page.tsx 34b9e89b96a47f6627cdffc75c6036fbd0efaa4568cf576a4f18d226257c74d5
// input: apps/web/app/(main)/admin/shop/products/page.tsx ad1994c56a204d140d880ec9b8c7749a2edd76040c0bc905b97bfe7ba8beb8c6
// input: apps/web/app/(main)/admin/shop/withdrawals/page.tsx 97e569d083c05cd70f425548514749cd994d17d08155cd4e924e165d92b91f94
// input: apps/web/app/(main)/admin/signin-rule/page.tsx 234f00d4e37294fe89882b0fbf63c52ef9b3cac9741b50907fe614b612493b17
// input: apps/web/app/(main)/admin/site-map/page.tsx 8cbbe5893efd839de2204b29f71c2d1851ba1cecece30d4159da9d32df72ba75
// input: apps/web/app/(main)/admin/skill-batch/page.tsx 67e8f178ae667204c4326aecc96c60aa42acee4ecda9a0c5b091602891b82535
// input: apps/web/app/(main)/admin/skill-categories/page.tsx 76931b223238a230ec4f255544ea810a852e696531286de049940e37a5e286e4
// input: apps/web/app/(main)/admin/skill-market/page.tsx 5e735af187d4f3b199fdac2930922b3d42d5f0ae0502bc6a6a272796b6514f30
// input: apps/web/app/(main)/admin/skill-stats/page.tsx 4eb700f622a27460896da06f8f75fa6f853bd8bf8b344d9e015e1488a1d9b471
// input: apps/web/app/(main)/admin/skill-versions/page.tsx 1d5d86d77c0fe79e21a8bfa053d3f1abbce2bae436d425d2a4e562376f2f9d46
// input: apps/web/app/(main)/admin/skills/page.tsx a384f428eccaa8784d1c6d265fdd1020b11cbdfbdfb7fcec18b9f190c2e96888
// input: apps/web/app/(main)/admin/sms-receive/page.tsx 245de8003cf8d75cbcdf5cf1042d8f51bf4ea9f72f1ff2c20b3730e5ef665c65
// input: apps/web/app/(main)/admin/sms/operations/page.tsx 92b943cc8da82fbcba47bb688f4b6f45c5528072bdf879b1f7b795f7d7aedde7
// input: apps/web/app/(main)/admin/sms/page.tsx c57e6c129319b369ae09ccad1deacf00c2758311545272561c0d4a10e557278d
// input: apps/web/app/(main)/admin/social-insurance/page.tsx 9c58198058b53de95554c0345bd4699a1183855728b79c4916671a05ce784a4e
// input: apps/web/app/(main)/admin/statistics/page.tsx 021ff3ac029d2dae6066b28f497bf0fd639d7eda44f56450f9ed65d07a5a9f78
// input: apps/web/app/(main)/admin/system/login-logs/page.tsx 0cf9c0cabbd43e39019efbca5cdc689267c308d69a8d99c1f0000ebef08113f9
// input: apps/web/app/(main)/admin/system/monitor/page.tsx c18e7e5c4fd45b59b0cd6ac1e31f0c7ec691657d65378b73ec443e989cab57df
// input: apps/web/app/(main)/admin/system/operation-logs/page.tsx 3f742f5ea674ffa44c678f7815b0d429ca2cb402a8433488ed719c4adfb2f629
// input: apps/web/app/(main)/admin/system/tasks/log/page.tsx 80c1aca4be71c6e87d79cdaf719448d2f0e54c51b7f9f2f43f1391b33c344677
// input: apps/web/app/(main)/admin/system/tasks/page.tsx 1e8a5a2146552802194b84b351b2fa68e044c3fb7a4eacab163ceffd4bbee5a8
// input: apps/web/app/(main)/admin/tags/page.tsx d10b85159d20f07c17c5f57394dcdf2a16c86c9147a55fadf7af6180ab97ce8e
// input: apps/web/app/(main)/admin/task-developer/page.tsx 7447ff13c1b1a924ee2508ad3fcaeb5fc6cea4af3ce82756e76e6981dd74a2e0
// input: apps/web/app/(main)/admin/tax-session/page.tsx 9f35e58ac4aaf8a44b712c5657519cbc8c008ad3a33ad1387be4c38f0880e08c
// input: apps/web/app/(main)/admin/tax/page.tsx 1497f25a3779c7d077fe65657c9cf944dc535ac2ffa2b4f5ec868c1add3cc9bf
// input: apps/web/app/(main)/admin/theme/assets/page.tsx b37ea65443d811f81f7e9c62eca8348820188b5cea740e1286bb7e27412992fc
// input: apps/web/app/(main)/admin/theme/colors/page.tsx 77b9a636b06783ba537ccd68a7f66710fc13212f99a94773ef7cca8e00e7b805
// input: apps/web/app/(main)/admin/theme/create/page.tsx 77d6086bc8a4c09f831b559a4b45303da006b9c66e09493d58a1b7a69f1d165d
// input: apps/web/app/(main)/admin/theme/dark-mode/page.tsx ed20a378d7e0a4bb4d8f7886031a047a8f0ce78eee4ab6d936474275c5a1e4c3
// input: apps/web/app/(main)/admin/theme/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/theme/export/page.tsx 8707cafce8db3eb08a69651438adce66fc6fbfd6752d3c7a5805282bc202243e
// input: apps/web/app/(main)/admin/theme/fonts/page.tsx c46f8e3eabb45f24989bbaf58bc1f1b6acb8f545b2b172e3fc99fdcb60a8b32b
// input: apps/web/app/(main)/admin/theme/page.tsx 6078be4d2be796fa8f82cd72207d1a2a63b667c1e9ec67a3c33b4073b5bd84c7
// input: apps/web/app/(main)/admin/theme/presets/page.tsx bdd620b41283ecfecb237f08f37787018549802c294b8e6577564ccbbdca641f
// input: apps/web/app/(main)/admin/ticket-reply/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/ticket/page.tsx cf8d771145e052946c499de1c498fd9b039ad841b34ab26dc55bb36a3316e4d6
// input: apps/web/app/(main)/admin/tool/gen/page.tsx b7268039ec0d2b0f5faf9efa03e980cab3fcffeffa1d6fcf6b1dc75a06c44048
// input: apps/web/app/(main)/admin/topup-config/page.tsx 2935f564e85cf1dba8545320762b2c4b8f3f22a6b94c4fdad9853ba03dc502ad
// input: apps/web/app/(main)/admin/unauthorized/page.tsx 4534bfa44f79ff8e2bf13b2a2ad26b24f0684283af672059d518f5eb21b3af42
// input: apps/web/app/(main)/admin/user-agent-assets/page.tsx 0fe240be5fe71548b44d42baa8a3b906430b49b1005137faf0845012660e4e41
// input: apps/web/app/(main)/admin/user-agent-audio/page.tsx a43d49b6eb232dd277ef3896fc3a483ec71e3efbf556250b613c4719e93bd491
// input: apps/web/app/(main)/admin/user-agent-context/page.tsx 0d2802ee67f5166c82a1d589b40f0f5031986b4d87e68a7cc8d5ea854e100dfe
// input: apps/web/app/(main)/admin/user-agent-image/page.tsx e4106bbc18b06dbb384f7767c88896a532e0ffc05ad940a77368aa48c3f1b920
// input: apps/web/app/(main)/admin/user-margin/page.tsx 1494b33a8853b7697e4c798738fa06d9b997088991bfd100da9e9bb5e6865890
// input: apps/web/app/(main)/admin/user-stat/page.tsx 80e9668fc72d704c268715ca1545624961ffdd01aef1d9bcc5c454cfed0b57a1
// input: apps/web/app/(main)/admin/users/page.tsx c767a27cf54ce165465d9ba64efecad23ede0eb84294961f4a778c72cb713eef
// input: apps/web/app/(main)/admin/video-logs/page.tsx 91805c108159a674255a730b05bf2ceefa9e2595efdb8d1bd47254c54addd9a9
// input: apps/web/app/(main)/admin/vip-enterprise-leads/page.tsx bba4e1d154c989dd4fd4bb8d7771e6973fca3772daccfef953c9f9a161988ab8
// input: apps/web/app/(main)/admin/vip-funnel/page.tsx 13b9bd5d1bd0db4a87bb2f989b2b5e355e029b25d0072036a47605601cafc127
// input: apps/web/app/(main)/admin/visit-tracking/page.tsx 79aeab978407aa0116ed9ac834aff80c26c843246c64f76ad5c2dd8e581dd19b
// input: apps/web/app/(main)/admin/visit-trend/page.tsx 8024451c9e787379c07998d9ac623c53f3f991adc0a869fbd6bf50c39873afcb
// input: apps/web/app/(main)/admin/wallet/page.tsx 8a202e988367afd70d9282fbe6646cc3a6adae6872d19ba4880bc7dba92b7785
// input: apps/web/app/(main)/admin/wechat-hub/page.tsx 83b71c39acc048a06165b74a7735c5ac2e50047fea4252db12d2e7634955cffd
// input: apps/web/app/(main)/admin/withdrawal/page.tsx 0785e5f1e972609f011888b5a7a97204389bd14055a3149b62d0066f8fa73cdc
// input: apps/web/app/(main)/admin/workflows/page.tsx d688e764ad63eafed37fcf0b5a37b9b0f88bf2c319574c2a440a140262d19b22
// input: apps/web/app/(main)/admin/zhs/page.tsx 29b6e90ffd96cac1acdc1a20a7d30aa46f1066bbc44dc4e52de6a59b693a57fb
// input: apps/web/app/(main)/agent-canvas/page.tsx 540ed206e76b126e34ceef45729f3c41dc7806221307a8c35ad2e969b0fd21d4
// input: apps/web/app/(main)/agent-kanban/page.tsx 407708aa64c2e3312a29b075597f5186a32517d3c250659b2a5c20e08839af12
// input: apps/web/app/(main)/agent-plan/page.tsx b9bfb43736fa7955ec0aef8ff68c5bf1122fd3eedbe520f3e5adac1361974473
// input: apps/web/app/(main)/agent-plan/progress/page.tsx 15ca12451caf9c99c5a24432b0c9a503e141149f1890bc3ec99d6ba65f4287b0
// input: apps/web/app/(main)/agent-runtime/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/agent-teams/page.tsx 4eff7fa213a0d6375c1eb6cec132dfb192d0e16e9a189b16eaa4aefb6b684f6d
// input: apps/web/app/(main)/agent-timeline/page.tsx 9787dce9642ddb24126e4c80eedd32694a8d6d7d9bac4223f39c116b7380390a
// input: apps/web/app/(main)/agent-workbench/page.tsx 6bc4a3f85e7d86dfd3c7aa3d1a4296b7d430f763343e66dc700daac237a2e2f5
// input: apps/web/app/(main)/agents/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/agents/categories/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/agents/categories/page.tsx e5c9a4b09955d50cc7fc144e857dcf1d28d05903802e831c96912022fe9f7d55
// input: apps/web/app/(main)/agents/create/page.tsx d0a43b5557a48fbeb58d26258367aac9d24113b87d2404999f951a43ff62677b
// input: apps/web/app/(main)/agents/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/agents/featured/page.tsx 712e86b137d287a9da4e3fef770c7699ae8aab965aee4e59436c6321d2c02fb7
// input: apps/web/app/(main)/agents/my/page.tsx 8d84f1e25295e346408f8d236d89c4bcb55390dc38fdf2006f11c2b289d3a0c2
// input: apps/web/app/(main)/agents/page.tsx 5dc6f48313167a0c909132092ba06c24f9153bf4e1b0e3f1701c9304a00d3209
// input: apps/web/app/(main)/agents/stats/page.tsx bb9a94fdba3928710145c0f55586a206fdd4018a85a796e0b6bb88cd384abb4b
// input: apps/web/app/(main)/agreement/[type]/page.tsx d5245a616e8c78898ecccf29b11318dc7e8b905e9c16650dce085ce05eeabd2b
// input: apps/web/app/(main)/agreement/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/ai-career/page.tsx aaa4567af25774be29eb5344e2f69e639d640b1185ff8d3efe03c30642ed8afb
// input: apps/web/app/(main)/ai-generation/page.tsx 31300a6a58861312b20147157d4587232e851fc9a63c3954e468b2820e4bd4cc
// input: apps/web/app/(main)/ai-generation/video-tasks/page.tsx 16bb655126dbbc3ba60ed54d18a5d2b1d131881c1b66dfc214314a6cb61de5bf
// input: apps/web/app/(main)/ai-news/page.tsx 7506bcb7bc5f73f7c0d51b3401b7d5b54ae7beb63cb20931a9fd54bf82f73b4d
// input: apps/web/app/(main)/ai-skills/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/ai-skills/page.tsx 9adba57789bb70a90148b7449dd93d4392487b0659a28018bb89c6494496f79f
// input: apps/web/app/(main)/ai-world/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/ai-world/create/page.tsx 097a39705b0ce2b59498b4c92b321429cd6a1f895868c7cdce978f6be7994d50
// input: apps/web/app/(main)/ai-world/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/ai-world/favorites/page.tsx 61958ceb3abbae4641bc785729da82179efad94b9b3838d82ae2fa4af5101e54
// input: apps/web/app/(main)/ai-world/page.tsx 034ae4047af6f444b0ac0b46a9b3c9e70d4921494040a5b91a24ef720d149000
// input: apps/web/app/(main)/ai-world/share/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/all/page.tsx ad8f8ce1ae2303ce186a6fd4a36de35ea88edc85e03df1afa11a6cc13eea9544
// input: apps/web/app/(main)/announcements/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/announcements/page.tsx 7ffb0243534e39873b1c63bfd524a9a78ac0a0ae52cf5df92b8f3fcbf9d4a28d
// input: apps/web/app/(main)/app-permissions/page.tsx 2c545a93b76c0a231440ba9d43ac6df057141d2d5a65d84d24fda2960df77915
// input: apps/web/app/(main)/app-square/authors/[userId]/page.tsx 72b0194f337be5c3c41fa5b40737bcb37273ab190a1deaec154bda3cd81d52e0
// input: apps/web/app/(main)/app-square/page.tsx fb7e06f3b735e42e5bbaa6df81dee32a18dc81f6a341decf02d622102f41cf94
// input: apps/web/app/(main)/apps/[appId]/[[...pagePath]]/page.tsx 51e6441077a94791443a15ce0ee99a55d93473eb09ba98b3863723e63709cc68
// input: apps/web/app/(main)/apps/[appId]/data/[collectionKey]/page.tsx 8da8c36e7c203f3f26b22c62ebaa55a0655cc13a84171a63400ded466c3ffc08
// input: apps/web/app/(main)/apps/[appId]/settings/page.tsx 2ea874370d8dfd3dd39488b7c12498176184a924d660e39ff6c2fa8aeb3a18d8
// input: apps/web/app/(main)/apps/page.tsx c0d87df9773b722e6bc6616cd418f79d79b28f50dd66d59d9caad0d67de6f8e7
// input: apps/web/app/(main)/articles/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/articles/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/articles/hot/page.tsx 9bbc4d6e881c02b6e2c88867b7876ad87d3b683d455f43b83cdf67cd91642523
// input: apps/web/app/(main)/articles/page.tsx 1a337270ada1b67a2445f2b4d2c3e053db75d4daf06962744f9b60616d77607d
// input: apps/web/app/(main)/artifacts/page.tsx 4c46e346d1244aef54ab5c90fbd97bb05af9ac9cf9854488b3656ba0d1460a39
// input: apps/web/app/(main)/asks/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/asks/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/asks/edit/page.tsx 469067a4b3b4f125cbf3f3e6b72f6ebb3a725820ff9c19ab3c9ecdc2598a3552
// input: apps/web/app/(main)/asks/page.tsx 49cb2a46c07601b41c56060e6e8f1666391b9cb72fa63abededa096d341d01e7
// input: apps/web/app/(main)/assets/page.tsx 15a0a78b5490ba0e2e65a44b235c0aeeb1a435175bee84f9fd0738c23197d815
// input: apps/web/app/(main)/automations/page.tsx a291b7d23af315c3ac9952fd31c05947f77c5ec9f9b3ce6c5a816a169b127170
// input: apps/web/app/(main)/available-channels/page.tsx d0f2f3006c18ddbf8bf97b97786b224e4c3135e7f33d9642a33df88d92c92eae
// input: apps/web/app/(main)/blog/[slug]/page.tsx 007b5b726409b647f54565336c04a83314dfa875417ba3e6af5db27622ce60d7
// input: apps/web/app/(main)/blog/page.tsx 825bb9f63ed44580b9e8c99ea906d4a18e076cce74bafbc089bf1c26167dbe2f
// input: apps/web/app/(main)/business-card/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/business-card/favorites/page.tsx 25a653125f3bc8335ce10abc0a1b85243630f29e09d2458aa78393ebc23baa5a
// input: apps/web/app/(main)/business-card/page.tsx 17f333c56a74ef6aecd25c6a8690d5c630a44247eff8b33e6b191a1cfb524eb9
// input: apps/web/app/(main)/business-card/share/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/business-license/page.tsx 07762a31c5107aee9e1c2719431f4c1891fa97fdaca9c1bf09d83e9bc485cae4
// input: apps/web/app/(main)/capability-apps/[id]/page.tsx a9b16b439a0d9227f3391b8c7929f6be4118d06f25a8930be5afaf8b58e5d841
// input: apps/web/app/(main)/capability-market/page.tsx 9e5d247587375c9ba8480f6324b75165958c53b965e6463b464a879f6a3573c3
// input: apps/web/app/(main)/carte/page.tsx 02ee452184df03eae7e5717e5ea8a64ad36ca17a6dde15b055ce282150673624
// input: apps/web/app/(main)/certificate/[id]/page.tsx 5dcc5b5105320a0545f6b5cee21fa59b7e585f99d35b43760a431322aff0dae0
// input: apps/web/app/(main)/certificate/download/page.tsx 04887ef738c560b1f385d53635c4bc47b383dedb82f32b7ca3e9faf65a291c06
// input: apps/web/app/(main)/certificate/verify/page.tsx 3a76a90b9ea291c222719062f2de98362560918faa89652307bdfd6c153a67be
// input: apps/web/app/(main)/channel-status/page.tsx cd96a600eeba925827c9f73793fb4458e3585216ee01365efaf23e47378b5319
// input: apps/web/app/(main)/chat/favorites/page.tsx aef94db0f3d61cff04158290af1beeb3c20d53942b980566bee5d52aa4a45fb2
// input: apps/web/app/(main)/chat/history/page.tsx 3644d07b71ba79345c3ba369c03e49fb106292e654b5b150db51d728f65f5623
// input: apps/web/app/(main)/chat/page.tsx 0261263efff76a826432a84158595a7cab1ac807a7e902d0b16e075815e7999d
// input: apps/web/app/(main)/chat/settings/page.tsx 6d5cadd3d06751da105e9a6e3d858242baf3e1c71b2b860b9109f0ab61d498f1
// input: apps/web/app/(main)/chat/share/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/chat/templates/page.tsx b55bd7afb9bc9ef0c45311148ae0760e150c0261d649b013d0c7a6d46138d653
// input: apps/web/app/(main)/chat/workbench/page.tsx 9b48b2e08f11da8c24b76650cd9c26cf77eeeb2f73edaef46416571b950019b1
// input: apps/web/app/(main)/checkin/page.tsx 35bdaf6c87424738ce65425509611df58011ace125a86855ac4f931de3128efb
// input: apps/web/app/(main)/circles/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/circles/page.tsx f980ec0748d352acc3b396335c5a7cd102bfd95666ee47ba2263806b3640099a
// input: apps/web/app/(main)/circles/post/page.tsx 77f0904efa7ac0bf12abc54aa80044b8fb46a7a41b2cf1ca3f81d1615c9ade43
// input: apps/web/app/(main)/cloud-run/page.tsx e6f22a953aae6ac6ad39b9df8b7d24e1d631936757e87e9e2c63808212c108cd
// input: apps/web/app/(main)/comments/page.tsx 97aa2fef8ca7ecf0a691b5c83cbec4bd7f803217117e014f60cbe01a9cef49c6
// input: apps/web/app/(main)/commission/plan/page.tsx d3a068253f072d7083d83360990e202a37dba76f2810b6393cdc57ddce7beef6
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
// input: apps/web/app/(main)/compare/page.tsx bf200767262637948e88ec4a370e6b693b17ac949f5eb2de2fae484a9a1a3808
// input: apps/web/app/(main)/computer-use/page.tsx b95270d6313474e8d0b1825d08f4c8dff1e0e9428eb011128a97aa283c2331ee
// input: apps/web/app/(main)/connectors/page.tsx dd7e031cbc4e258dbf377077f0125d2e5f7b8a62e072d1d3f8af26b2fbe90e2d
// input: apps/web/app/(main)/contact/page.tsx 6d276a0b074ff2ca211972782e65908ba9434ec789cf82ddad556bbd173bd771
// input: apps/web/app/(main)/context-compaction/page.tsx 330015f020d2f46c70515de23b59db9dd5148152d80734566d29b37edc3bc21c
// input: apps/web/app/(main)/context/compression/page.tsx 12d6617fac9bc25097854a68c6721e4352488940c67237f6a95355a350f220da
// input: apps/web/app/(main)/context/mentions/page.tsx 8a7484a69a100ef6181e7f11659210607355f7105c27a01f0ecbaa68a091bf41
// input: apps/web/app/(main)/context/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/context/visualization/page.tsx cfa9cf873a7e4ce2bc46f66f4d90ef7ed4b5036997ce405a8af37c5a3f88fd03
// input: apps/web/app/(main)/dashboard/page.tsx 7637b067d7984e2e62a46350d90b12b00193a7462e9ca727f341768dde4854e2
// input: apps/web/app/(main)/deep-research/page.tsx c9128eb5b7ab0d2c521efcd3cf7c1932583d48253155f23d727cc79e4c4a82ca
// input: apps/web/app/(main)/design/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/developer/api-docs/page.tsx 5e7ab2e9c1d110efb69162ed751957aa239f3f8e2694f7e2cabde53d041eaffa
// input: apps/web/app/(main)/developer/billing/page.tsx fb95f407cb83036ed7aaed0003882745ceecde0f8eebaa68fbfc9c4320ca870b
// input: apps/web/app/(main)/developer/capabilities/page.tsx 408bb101025192ac59d591272fed30fefe5ae11f401e1abf500ae39deb432039
// input: apps/web/app/(main)/developer/conversations/page.tsx 8b2e64d4a8da3cd6648445eb724931117f0f90c15fb7073e7d11005132a89774
// input: apps/web/app/(main)/developer/enterprise/page.tsx 7a628a13664d618c9b4c7b61e8069e788b821bf36293cbe7e0d8b34a7b4e4dc7
// input: apps/web/app/(main)/developer/error-codes/page.tsx d9e553018d8c80277a9c78081d06fb82cb55f94dc86200919e5789bbf26131e8
// input: apps/web/app/(main)/developer/ide/page.tsx 42c29f8d9fd8d46fec00270e1d6fbc4a7b7d6343c38b32df070b640bcb9fbe1a
// input: apps/web/app/(main)/developer/limits/page.tsx 6366f232372f8e8f3ccd7ef36db7ab191d763643322073b3558cf9721df3ba4c
// input: apps/web/app/(main)/developer/logs/page.tsx b5789e05bb083c68b1b11132ae1686b784108371b701db766d42c38df0ba9602
// input: apps/web/app/(main)/developer/notifications/page.tsx ee69f3a3b744c248cbac82cc66af9e05c9e57444019c3d16fce4d8fabf03c8c0
// input: apps/web/app/(main)/developer/page.tsx f47c83d9984f4fc53b420df23799c705fb57b30bb004f42c02de6ef8eac6348b
// input: apps/web/app/(main)/developer/pricing/page.tsx 98ff5a53b9448a91c64ec733e291aea8f124e35458fba949d11d8ac943aa1b42
// input: apps/web/app/(main)/developer/relay/benefits/page.tsx bb891682ce223ec7e2e961b9935a9e47acaf06129fc2afc8af98329553f0fe4d
// input: apps/web/app/(main)/developer/relay/keys/page.tsx 83136c86566fa9ebfcc219e0cd2a8e9796dcb5ad4e49784a6e02cf2c7282d690
// input: apps/web/app/(main)/developer/relay/page.tsx 7051a2de3fd54035780e4bcd4a918cc196265d006321f6c612d279e1ad406036
// input: apps/web/app/(main)/developer/relay/subscriptions/page.tsx 0d6c216d90c2b4934577096badcd68599691f828823e4a130ea38e0a49d02d76
// input: apps/web/app/(main)/developer/relay/usage/page.tsx a3feba28b60c1e5f80ea4b6e58d752bb74a47eb06046967e10caee50d38b00dd
// input: apps/web/app/(main)/developer/sandbox/page.tsx 30314866d51ec6dbdd4216cfd239ba70a779b10e202fe4ef469ef8780e5bf854
// input: apps/web/app/(main)/developer/settings/page.tsx 9b074310e498749b277185c025381cf4f9ca48811a0acb7aba628ab19e673aad
// input: apps/web/app/(main)/developer/subscription/page.tsx dac5381a566e9975ba7523a049885713314a88d3a6160303b8b5d494d1235fbc
// input: apps/web/app/(main)/developer/team/page.tsx 4285778e1b2f0bbc474fc83805e0070cf3507c19ebecf9ef6f0c15c5d2458d32
// input: apps/web/app/(main)/developer/versions/page.tsx 569c3b7482996459ff8a8b010a64f6b19490c2b64615b611184a95745ca08bc0
// input: apps/web/app/(main)/developer/webhooks/page.tsx 123acc3fd90ade753d6852507e7f9dd674c03d8e30129451a26da7d152aff953
// input: apps/web/app/(main)/developers/page.tsx 910d713d01c9003a601923727cbb3524fe7f344276d7b4f61615d4f921873cca
// input: apps/web/app/(main)/distribution/commission/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/distribution/company/page.tsx ebec3621ab7e3a67b1b7a35736b43765ee63bd0a53ae3ac91c2bb3aa9959ab46
// input: apps/web/app/(main)/distribution/orders/page.tsx d9930c2d3afd3b87777724004b9468fdec41ca7676c5a9a8807a569ecebae9bd
// input: apps/web/app/(main)/distribution/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/distribution/referrer/page.tsx 727c6d3cc809cfa5c34f98358dca5c949dd7b93b74b15817328a3aeed136f810
// input: apps/web/app/(main)/distribution/team/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/distribution/team/page.tsx f628ca417e1019c1f9009c93627ddd2cff130e0becf73226c4c5d1d7d124c9e0
// input: apps/web/app/(main)/distribution/token/page.tsx 2705822eb5b6abddb31f8ab72cba33f220ff043e470fb11dfb365a4529e9c47f
// input: apps/web/app/(main)/docs/[slug]/page.tsx d9e39fe33ef0fb967b1a6d248330be44f86ef1f4383ea8eeff3e6596d4f58284
// input: apps/web/app/(main)/docs/agent/page.tsx 88ae9f51c129d60bbcc76814b9edfd0e385fa9b8ce501cefb5bb7f5b0fefdb97
// input: apps/web/app/(main)/docs/api/page.tsx 416cb252b8f576936ddc702601c0e9d512401fe44b4396d6c6ac21167869b81b
// input: apps/web/app/(main)/docs/manual/account/page.tsx 0a46707c979a7cecb1c370b784d3d61f0bf217fb06776501265bd4db6620e110
// input: apps/web/app/(main)/docs/manual/agent/page.tsx f1c5c0d565250f5fad2084ba9617c7b4fc6214eb1b8e013a33ea5fd976058a22
// input: apps/web/app/(main)/docs/manual/ai-chat/page.tsx 43eb360bce1484c8430e9424992da93c589e3a07fdbad520497d42babcb6f618
// input: apps/web/app/(main)/docs/manual/billing/page.tsx 4c789b78c0580c5a3d5861b1e06f0e5b970713d6cf7ea97eddc0a378dcd94754
// input: apps/web/app/(main)/docs/manual/developer-access/page.tsx da0f9bb5a7b00efb746b8061ab055e1ca0eaa761cc38de3ab0b285d4e7586e6d
// input: apps/web/app/(main)/docs/manual/faq/page.tsx b93a7810ea7c04987edc62ae50ea85c887f402db675f9c113ea2860a09f81032
// input: apps/web/app/(main)/docs/manual/getting-started/page.tsx 2e78aa40826b26ede6a1d9fa8182ce6d6391d4219deaf1cba22329859f66d61d
// input: apps/web/app/(main)/docs/manual/knowledge-base/page.tsx 9137d5c3775357e8fef203eed7abff64f02bfba1f8f91ff2a1880c838713983f
// input: apps/web/app/(main)/docs/manual/page.tsx 97833bf3d696ee114df84ce523dfbce5b1989feeaaad6719020aa0717d17a59f
// input: apps/web/app/(main)/docs/mcp/page.tsx de6d46bb42393dcf5d4fbe2504210bf2f763e326efadc3eea732f663e50c84f8
// input: apps/web/app/(main)/docs/models/page.tsx 44aae78aa5fe4946d8736537e00fe3c8152da7d76d1a3e22959299c603f2eb35
// input: apps/web/app/(main)/docs/page.tsx d3c076be13e3d8fe66f5e112546c10df7481a96d2dd266fa50f8fe07e904119f
// input: apps/web/app/(main)/docs/quickstart/page.tsx cb1a8c5333eb75a9de2f9c3a2595cdd14199745073ba5ce6e03d57674964889d
// input: apps/web/app/(main)/docs/rag/page.tsx 61974ae19ba4664fc094bba9c4bbc8e73c541d9aebe2019951101fc154f8ff2b
// input: apps/web/app/(main)/docs/self-host/page.tsx df1b1b6e2f8df94a76454e4625ee4e69cda939b5237e75a009c622a66581607f
// input: apps/web/app/(main)/docs/team/page.tsx 264460770c0fb6d89a89f2ee1a7d50355726339ba4ef42aec2cbaf5f6df9983b
// input: apps/web/app/(main)/docs/workflow/page.tsx 2c6759641eb0999d18d7a89dac2c7f33feca3eca82ff456e45726547ad7e93e7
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
// input: apps/web/app/(main)/drama/page.tsx 0e2297ad64c63f471180e53ae2be769fc85f59e216b3a5c6a25a8c761981e60c
// input: apps/web/app/(main)/earnings/page.tsx d0a238192f3dcb6e362d17c419fa8b2b49b0ad5ee4f3a037882252687d88a4c9
// input: apps/web/app/(main)/ecosystem/connectors/[key]/page.tsx 649921ad90ae634ad73229afb80fd2e9f17130909500ab42f6e4478b3b8399d9
// input: apps/web/app/(main)/ecosystem/expert-packs/[slug]/page.tsx 098fab45a09bd2cf6ceecccf47cef0ed94dff9daa2efc87dc98ee3ec6ba51d7d
// input: apps/web/app/(main)/ecosystem/expert-packs/page.tsx b3874012bca5399c92bc75fb664ca004babb2448ab83f7853548e1aede67dec7
// input: apps/web/app/(main)/ecosystem/page.tsx 304843efa248b37a3b20428ca6babdca49ddb82aa8dbd38c81900ca92f28667b
// input: apps/web/app/(main)/edu-ai/aigc-tools/page.tsx f921b288b6f01f17bb0560adf2d85359dc1f14146e0856fae563573be78b21ca
// input: apps/web/app/(main)/edu-ai/certification/page.tsx 6e592a3c881b35dadef9ae218cc7dc93a5fa085aeb2813f7b848d7318ab0c702
// input: apps/web/app/(main)/edu-ai/courses/page.tsx c1d8d0cb8928fde5830bbaf0b6819f174c8161a44e4aea67a327fde2e560567a
// input: apps/web/app/(main)/edu-ai/map/page.tsx a651cad71fb7b3b7e1dcab7c8aa0011e5c0504d73e777286be4cb1a2756600ce
// input: apps/web/app/(main)/edu-ai/marking/page.tsx 2d639823cbeb06d97e576e9b8857adfb296ee24db8e925298c5c1e9bd2455631
// input: apps/web/app/(main)/edu-ai/outbound/page.tsx 205826ff80fe18081cd87af9371b7229649a088252178f9040e113809a5ca174
// input: apps/web/app/(main)/edu-ai/policy/page.tsx 0b16cb1cd64d14583fbe009d473cd08b07881d79a4a9d0dcf8bdaa54a72f0acf
// input: apps/web/app/(main)/edu-ai/tbox/page.tsx efa891460e70a742a7800720b42cf3445a0e40709b45f7ea3180c199e691e0bc
// input: apps/web/app/(main)/edu-ai/video-compose/page.tsx beafed53380455a09b6f235aaf4f4a48b31f7403703d4915b1ecb1860f188c7d
// input: apps/web/app/(main)/edu-ai/voice/page.tsx 9f01a091ba59f166f982293c5335f9c2bf2de16685e2bd689bd06896f67a337f
// input: apps/web/app/(main)/edu/attendance/page.tsx 641d6e7944597cf19f12e1971656f477fff45be919c42edc21cc48ad553f9d6e
// input: apps/web/app/(main)/edu/courses/[id]/learn/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/edu/edu-management/attendance/page.tsx ee249673237ea43b362e64ac999eea54c1e170455eb5433939a3fc06835a38ad
// input: apps/web/app/(main)/edu/edu-management/enrollment/page.tsx 12c8c72037a4f430badef0a336ad90e3165903e36285997131b46be7dafa01b8
// input: apps/web/app/(main)/edu/edu-management/finance/page.tsx 7b689e517db0b04f4b696c80cd42453643dc3568de577f08848410f4e28dacb6
// input: apps/web/app/(main)/edu/edu-management/grades/page.tsx 995cbff800387b67319592f4b6ef107859ff49a08f1e944bf8092c45c8d557c7
// input: apps/web/app/(main)/edu/edu-management/grades/trend/[studentId]/page.tsx bc6a04718ae14638d59ed11026b720cb0706d9b6b1009a08362b9486c21ff94a
// input: apps/web/app/(main)/edu/edu-management/history/page.tsx 85a747cbb1fbb3a6c2e0b5ecbcca7e7fc926c701c97375e357c51c9291dd91fd
// input: apps/web/app/(main)/edu/edu-management/homework/page.tsx 8a544efa39c6f7c569f8ebba0a92c54a670ad7c29bb295ef6c88698a9a29dfba
// input: apps/web/app/(main)/edu/edu-management/meal/page.tsx cfa4fd031db3cffecf6996a48082b0c5006005a82014ebfc45b0ba270b8244fd
// input: apps/web/app/(main)/edu/edu-management/procurement/page.tsx 41e741db565702650780fbfbba34ee1b4e22e5fbe5cb12ad2971bb62137df4df
// input: apps/web/app/(main)/edu/edu-management/schedule/page.tsx aaa79835424b6152cf62fe5a490d3a3223191ed270db8067a81e923248f00381
// input: apps/web/app/(main)/edu/edu-management/scheduling/page.tsx 5ee1d0f6e76fb0e6bd806814d02a02d914c30a18f754e2def172d3c39a856864
// input: apps/web/app/(main)/edu/edu-management/study-plan/page.tsx a694a3bcf917afe21dab9bf015fcc45374464695a31d9812080d144a00503899
// input: apps/web/app/(main)/edu/parent/bind/page.tsx a8e8780b2867a2e894971517455c15138d40dba96079d0058d1825349dbf507e
// input: apps/web/app/(main)/edu/parent/children/[childId]/attendance/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/courses/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/grades/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/meals/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/study-plans/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/page.tsx e6564d8463064d05c9b5bbf9dd4b8935628bf67f4821056918bc8e1c32ddbb0f
// input: apps/web/app/(main)/edu/progress/page.tsx 0b8213e29d9585a9c4809eb7b0a327f84107326ba6e84eb2ea98c7380f975612
// input: apps/web/app/(main)/edu/qa/page.tsx 196c22cd21eb6e99d550a2dc33cddf1b94958173480ef8360e58da1e86405421
// input: apps/web/app/(main)/edu/schedule/page.tsx cd73bb1ead0d5ae6ddadecdb00995aae82384bd1a5a29daaefb17b96ac60778b
// input: apps/web/app/(main)/edu/shop/page.tsx 0c1087fca82ca18688442f6077a03f00c3e975ea1449117de32dd58dec4c2596
// input: apps/web/app/(main)/en/use-cases/ai-design/page.tsx ee9a755b291d34167d0c3ac7542ac4221c2d84de361c46a25c6aa4e31697f4ef
// input: apps/web/app/(main)/en/use-cases/ai-edu/page.tsx cb3d456d3e9bedd9fd6ae86535c6501570998cf1bc725161d3361bc9918384f7
// input: apps/web/app/(main)/en/use-cases/ai-marketing/page.tsx 64e693d58440baa55993244092816a1832aafb487f1218c127abf392c32e4dd3
// input: apps/web/app/(main)/en/use-cases/ai-research/page.tsx d2ab98a2d227fe0aa422fd9efc8bb3c3427116e910ce3bbdbeb3c2fd0d9cfaa4
// input: apps/web/app/(main)/en/use-cases/ai-translation/page.tsx 80139172de71e9d3a2e4affdaf178ef360e84c91e58f6c8ef8a09d1acf77a870
// input: apps/web/app/(main)/enterprise/inquiry/page.tsx ef93e43aaa2f0690b23ff61610ffad21a45dd78e364fdc609f51c67c15f91dfd
// input: apps/web/app/(main)/enterprise/page.tsx 762e591ed44e934af31884795da51764bdc56f32ede16ecdeecda1d3a654bcaa
// input: apps/web/app/(main)/exam/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/exam/[id]/result/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/exam/page.tsx f2ef21f33d2c658dd3fc2801fbeb583dd73115bbfdd6d13be02b9f9f6d198456
// input: apps/web/app/(main)/exam/wrong-questions/page.tsx dfbbece2c628b01ea5ef35b09851603cdff41f28a9e65357258baaf1c3c9fa74
// input: apps/web/app/(main)/faq/page.tsx d0194c64b7ced40f5ad7462f7d5fd75cce8cdd309f0f4475ba89a32f334199ac
// input: apps/web/app/(main)/favorites/page.tsx 255f67f78b51c3d030888539db30ad22659bf99cb7067b6fcfcd0e41eac0ee2a
// input: apps/web/app/(main)/feature-center/agents/page.tsx a4778b194280d8bce00733e48aa5b13c336662facaf3e7e28242955b30c82e80
// input: apps/web/app/(main)/feature-center/apis/page.tsx 24981d0c39572a31a930fea01a8efa5d256affc290e175c7e8de37b7bb83f207
// input: apps/web/app/(main)/feature-center/documents/page.tsx 159ae9c0eb68bdd3723e07f89187e1652572f0baf0112ed23730f437b9b494b4
// input: apps/web/app/(main)/feature-center/models/page.tsx 453118c7abff06fabdb7dd6f58da8cbdce2be2de038972a433ba50f377ee160a
// input: apps/web/app/(main)/feature-center/page.tsx c704242f29acbbcb2f0e16cc4e90dbac5ee7b0e59295821bcec0ec303f1f2608
// input: apps/web/app/(main)/feature-center/sdks/page.tsx 7cfc6cf16c90fdc2655b0857573fd76fa7291a964a8ede5f3c37163a738bc483
// input: apps/web/app/(main)/feedback/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/feedback/page.tsx 7be3a932fb30707491c3d298e4e447fbd358ee2694901b4026194e590723d8c3
// input: apps/web/app/(main)/figma-import/page.tsx b4dc6504ba4f92b7ebd2146abe02207d72c1846bb7166aab9a3a015dcaf8c065
// input: apps/web/app/(main)/finance-ai/page.tsx 26c39bd33f249bdd6e27c8006df266343d7f40277116d2d271a84d39dd06aa92
// input: apps/web/app/(main)/following/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/forge/page.tsx 77e1bee588e897c1e244c2c0edceb436b30d6270baa86389153dd0e4ce5ad131
// input: apps/web/app/(main)/free-ai/page.tsx de2907f2cfaad64da303f1ecca412a2f86dfd7a5674192004a0c26490cc13ffa
// input: apps/web/app/(main)/fund-data/page.tsx abb2450f2a1eab09085a4a7a3ccb3f2325c85e7183d4a494d01aae4a4b0f777a
// input: apps/web/app/(main)/groups/page.tsx e45c9487f368eb29b2cd6a078eb5df43c6d831a0b267a5df950f0c387d9f777f
// input: apps/web/app/(main)/help/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/help/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/hooks/page.tsx 7dec5e5a942f0f578e872e65a0221ad9c22343abc54e64744c2fcba47168961e
// input: apps/web/app/(main)/hr/my-attendance/page.tsx 2b37f72f0e3a0e95be9f31e034ac0a658648571b159fa256a5679bf3060fb144
// input: apps/web/app/(main)/hr/my-expense/page.tsx c6f0b2acedc04a788d57fe4cc6332d22062c644a9637f83e36bc89f34723a508
// input: apps/web/app/(main)/hr/my-leave/page.tsx 0b5de1a6c721b8e4e607bd988fddbdd66b398020b714fe07d7cb628ab7de9b2b
// input: apps/web/app/(main)/hr/my-payroll/page.tsx dc2aae105ab92a557ec1f02681ea3d9a036035693ff860ab8538884789513a52
// input: apps/web/app/(main)/hr/my-perf/page.tsx 815b435dfac65c17b52bac0b77ce20beec2a5c07bb1ccbc13b79ab7f0ca5ab27
// input: apps/web/app/(main)/hr/my-training/page.tsx 23ecd4b1c6aebafbe817ee3e4e9a065ff08bf67e258554e5c0f0c2f1482f4b17
// input: apps/web/app/(main)/image-gen/favorites/page.tsx bf45a3b98d2c2dc6bff2b04e107598cb5ecf09fd6048c4c51f4a7086ff4ce7fc
// input: apps/web/app/(main)/image-gen/gallery/page.tsx 6020be53b3a4c336c3d264fb2d03a208a50c4b487406cddc0ff196b729bd2722
// input: apps/web/app/(main)/image-gen/history/page.tsx 9fa7821a5dddfaa63fe32849962c1433d788e91276c5b1c2052f29f2abf436a9
// input: apps/web/app/(main)/image-gen/page.tsx 50871b96c27c2c0085eb8257a8e14d4100c64db04572d4b79a2087db8317e50b
// input: apps/web/app/(main)/image-gen/templates/page.tsx 60a106a9c8b8cea534901c46f0d970c7eb90416a70043ed5d05ef15ce6814dea
// input: apps/web/app/(main)/invitations/page.tsx 9d17050e9d17b5b434f374b3883234c1bf3be3f046d3afd749638ce89d151343
// input: apps/web/app/(main)/invoices/page.tsx 308d4d880f67fd68329aacc33fdfad1a34d6c37fc67b75b69dd9669ccf1a54be
// input: apps/web/app/(main)/ja/use-cases/ai-design/page.tsx 4fb48c644d7e7d0c4dd103d40668d2f53bb861fb0b0f0d4d3b7887021e360404
// input: apps/web/app/(main)/ja/use-cases/ai-edu/page.tsx 48973889450ec3cefff1a6253b7348e6da76429f68c2c4b77b13b2fab6f924d0
// input: apps/web/app/(main)/ja/use-cases/ai-marketing/page.tsx 57868d43f15a31640812895de39d376c5f47c47a293fb81f697c58351e4844ea
// input: apps/web/app/(main)/ja/use-cases/ai-research/page.tsx 117f9cb1634af7929cfd01ef808c7efa324d662e3f17bf93a97b6f48f0d513fd
// input: apps/web/app/(main)/ja/use-cases/ai-translation/page.tsx f03c4e7e2782a2b8061ae7641bbb35477642d9987a45479966fa4c80f48008f3
// input: apps/web/app/(main)/knowledge-base/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-base/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-base/edit/page.tsx f88ede4d2a47b74b8dbbf5fd967db3608db93c46cbc62282030a4d0cba665ad4
// input: apps/web/app/(main)/knowledge-base/page.tsx 69b1d71f2a381bb977c65ab0091fbf0a63a3a9ffdb83bedf410d5106a9214329
// input: apps/web/app/(main)/knowledge-base/search/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/knowledge-cards/page.tsx 93bade5fc5c4e15d708f1a98ee2649eecdcbaf2dbbbb15d9538215210e9c2eeb
// input: apps/web/app/(main)/knowledge-graph/page.tsx fcc8e960ceb7d38c2ba5927fbd06b5162b972d5bd89bddefc5115ebac1d76a1e
// input: apps/web/app/(main)/knowledge-planet/page.tsx df1f6d679da4e2ac65b411774a327fc40dc9b38378e8e2fbd558f9dd5990c65d
// input: apps/web/app/(main)/knowledge-rag/[id]/chunks/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-rag/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-rag/manage/page.tsx d53aea74b80630845572b4c24a0038faf023df0aad8320812901d7b9c0c1b360
// input: apps/web/app/(main)/knowledge-rag/page.tsx 6a48d3102453746911e51e488d17e25f9b2cd336f54aea1abf8a528b05e348d4
// input: apps/web/app/(main)/knowledge/page.tsx 963d2e10b69568e7cfbd9b5b02151817b1cb84ab86a12f8929934e95792d8eb0
// input: apps/web/app/(main)/ko/use-cases/ai-design/page.tsx ff4d046f9c151d2d28f550f14d3f4e093f8ad3f94dc43dc046f34189c2c0ad4c
// input: apps/web/app/(main)/ko/use-cases/ai-edu/page.tsx a6e9ccd446dbdad7b92245ee3e56ab595e4c06c2c4b29fe47c0bc0327f3b428a
// input: apps/web/app/(main)/ko/use-cases/ai-marketing/page.tsx 01691947c725e705a3b0351e7b462c572102ce8eb4991aedd8fb8e2b4e4654a7
// input: apps/web/app/(main)/ko/use-cases/ai-research/page.tsx eb42800b8afd9440d2242aeaba31956cd543afca02260f1e837840fd43ef8794
// input: apps/web/app/(main)/ko/use-cases/ai-translation/page.tsx a82b54535577de04003533435641797db690aa6e0c1edf2be2aa1d6026c28a3e
// input: apps/web/app/(main)/learn/[id]/homework/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/[id]/rate/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/buyconfirm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/learn/page.tsx d7755688a80e637fc779276b0a31a69b4cfc4ad0e813c1a088848aba645e95f8
// input: apps/web/app/(main)/learn/payment/confirm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/learn/review/page.tsx 1ff2d74b1617db34536dd1c87675f7fe0ec36744508ecbfbbb50641a522a38eb
// input: apps/web/app/(main)/learn/topic/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/topic/page.tsx ff200d0f2ded17a7a63feba99af713334da71992cb51b4bdeb269a4f88082a33
// input: apps/web/app/(main)/lecturers/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/lecturers/page.tsx bb486eb13eb64c7e0fe47b0edb5e126b791234ef5d2528a812936d27f1f0b50f
// input: apps/web/app/(main)/legal/service-specific-terms/page.tsx 32c70ee8c0eb93916118c1cb67050a766c32f0ae86b703afb2ebaf2a5c51e187
// input: apps/web/app/(main)/legal/supported-regions/page.tsx 69e4af9dda1fb56fa42e007caac458a15fd3d5390560f332b12377cb4769303d
// input: apps/web/app/(main)/legal/terms/page.tsx b4536b1cdb949410cdbb8601c615bb979693f50b7c6eb60b275001dadc35cc3a
// input: apps/web/app/(main)/legal/usage-policy/page.tsx 5ee054547344e87d802681d3e6703ae483712e0bc179e734d7383e66aa13f6b4
// input: apps/web/app/(main)/letters/page.tsx 7bb6174dcef7d280f871bedbba2c779f071c456be21b03ef7b50425726caaf16
// input: apps/web/app/(main)/live/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/live/[id]/play/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/live/host/page.tsx b25f85251337ef05c42bbf99474b3b9f5d5cfc3f070012b75a42c14acb79d62d
// input: apps/web/app/(main)/live/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/master/approvals/page.tsx a6b528253e38766741e0e7f845b9c9222a865721c6ae422eb4ecd9d42158aba0
// input: apps/web/app/(main)/master/page.tsx 8efd9c2a543e50965bb9591907a75dbef11a2c6e1be070d897f4be0bc3b319f3
// input: apps/web/app/(main)/mcp-projects/page.tsx 13c7314281ca7bbdef2bb1da4dea7b9dbbe11755d545f4c01c55001c298e368a
// input: apps/web/app/(main)/mcp-store/page.tsx 9eef5040f103a881b79a3ef546bcc1418cd6e88d90f8a836ac9ecc0134d485a6
// input: apps/web/app/(main)/media-tasks/page.tsx ce573fa21d038099470ea8bf98b415439a6d94a2d0b5aaac2039f1bf7ca2e567
// input: apps/web/app/(main)/member/addresses/page.tsx 9491feef5f9569e598854b20172b4ca2e301609c84bca6424b5bcf26dc507bf6
// input: apps/web/app/(main)/member/benefits/page.tsx 8e838404abc12c6d974d09289fd171d8faf851cf784f05db9f2e478ae2bb7ca9
// input: apps/web/app/(main)/member/coupons/page.tsx ed3ef371cc19a25cb52dc2c0811579e7a8f59d16b35dd2c13ec4beaf7b4c95ea
// input: apps/web/app/(main)/member/dashboard/page.tsx 83cfb939a95f0a6c739019f0d44d933945d87a64a541574a2cb5a568f57a7345
// input: apps/web/app/(main)/member/exam/record/page.tsx 2d00085bd4634d8bbe10cf44ba82e9e6cb76e04bb49c75742ba311bf96a3aceb
// input: apps/web/app/(main)/member/exam/sign-up/page.tsx e55ed54c5c3f1726dd2ed6aa64ce11a9cba39115c4cf38194b68c7cf24bc63fe
// input: apps/web/app/(main)/member/history/page.tsx ab2065350d5aaad0a661d4d8b26992b1d405b562125aa9d6d057b6953b84dcd3
// input: apps/web/app/(main)/members/page.tsx 6dc81c679a61c344d8cf456c62c55aaec0c37b7ffde5f90675cfc4828a8e24ea
// input: apps/web/app/(main)/memory-manager/page.tsx 9f117139c4a3eada19e78f7f9a023bd74d1e0969891bb6d05d1db63b82e04e81
// input: apps/web/app/(main)/memory/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/memory/new/page.tsx db9d4189fde7ec7f281bf046f6955f73bae5eb91b15d1c15f19ae242ea954a3a
// input: apps/web/app/(main)/memory/page.tsx 4d0189af855ea53099bffe9701ccc695710c733e3a4aaf2e94fecaaa64a4a68d
// input: apps/web/app/(main)/memory/scope/[scope]/page.tsx d3cf5def475b03c0fd96f57fa00a6557e248e9439786c0875dad1c82b69d41fa
// input: apps/web/app/(main)/messages/[type]/page.tsx 749b9152f64d21ebf7c802ace8b671b09134fe44726fc2185d6e5825369c25e2
// input: apps/web/app/(main)/mobile-dashboard/page.tsx f842ccb24512e07fcec014c94c08af18d0eeb34b699579956b0202688479c55d
// input: apps/web/app/(main)/models-pricing/page.tsx 7bfedb93e3f97f73026fb23da0e4eac53fed9c6d1065c1bf2c70c5adcd7101d4
// input: apps/web/app/(main)/models/channels/page.tsx 594ff458d743e9332b9b904df359a6edae2ca93c0b9b46f57432bc11d1e2272f
// input: apps/web/app/(main)/models/contact/page.tsx a9de0ff3d0758f63abbaafdb2dc69b8dc8215567c375b35ed4f0447e22933e60
// input: apps/web/app/(main)/models/eval/page.tsx 2efaddb2968727d39662249546db4010cbc30e1374f05b89d31f61590b095b97
// input: apps/web/app/(main)/models/openclaw/page.tsx 407e8022ea8451aa5b655571bc103b72c2d54ab1eb238e4be9e1cad20e24ce96
// input: apps/web/app/(main)/models/page.tsx 93b1f5f4d2aac5da5a5e7f5d501da81b14d2a57e6573939c489d2585301a44e2
// input: apps/web/app/(main)/models/prompts/page.tsx e6f2e312cbe43e1a080242a250be6399a25a30d8e359f41c69b65272922f2a4d
// input: apps/web/app/(main)/models/trajectory/page.tsx f48bddd3a404f83a1020321f9c6af97c5142c0e549a787a118cc101c2bb91c22
// input: apps/web/app/(main)/models/usage/page.tsx 62dbc51c85691ff5bbdeaaabb23fcbc8b7e243b2f5c51d20bcb795a3f41228cc
// input: apps/web/app/(main)/news/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/news/ai-world/create/page.tsx 3fceb25854b410753b70aa2cbb0bf6ceee97f7d176e7a26a9aad3329b560e6c0
// input: apps/web/app/(main)/news/category/[id]/page.tsx 9a4a74a52e0389d02f9c16d560907b2ba26abd2591906028fe504fbad9b58ccd
// input: apps/web/app/(main)/news/page.tsx dd5c43bc1af6af91f52295bdd04f7931b7693ee9275b3c5235959cbbe4b98664
// input: apps/web/app/(main)/newsletter/page.tsx cdba2b84b0d8d5fb0819ab75d90ff7f6483e66c9e333899f77dea5a129224d67
// input: apps/web/app/(main)/notifications/page.tsx 234af97b33a3e9076c7df611e78b9263abd68aeb0d7c1d1559b450cefbaf8c9f
// input: apps/web/app/(main)/oauth/authorize/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/oauth/my-authorized/page.tsx 1025628e21432359f39f55b1b89f1d0f3bc4e40bcec4f209d4158c3e8f9fe9cd
// input: apps/web/app/(main)/oauth/platform/page.tsx 77ac7b896b820fe09ce4e79ebda378d1058e4f03ac900671d70baa501769c4f6
// input: apps/web/app/(main)/onboarding/page.tsx e08b37819397cbcfc2e8513ddacca3ed72886ea9124bae18adb42d1f4a8ae932
// input: apps/web/app/(main)/openclaw/page.tsx 2c7b20e43f64209e364976a0a3428e5f9a620d444c1fc2c56022c416fcb2b701
// input: apps/web/app/(main)/orchestration/page.tsx c89fbe7170ac179786bb2c6f37296c805bc26d0ca01c2492571de25e5e058701
// input: apps/web/app/(main)/orders/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/orders/page.tsx 0dd850fcfdbbfa29509ffa4c9fe6413ec706d29be748806ee25dea1ae450c048
// input: apps/web/app/(main)/p/[artifactId]/page.tsx 021b94ee2d5632e61ce741feca948adad2f18ddad92122486943e1200b128471
// input: apps/web/app/(main)/payment/checkout/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/payment/page.tsx 7cd21159e077f3b68da7ef2da6aa4b470cd9fa4d780f60a15782a7dcc2654128
// input: apps/web/app/(main)/personas/page.tsx 520790ba2fbb82919fa66630a89ad72ec6df95cc750b6e6821051a69f8e70ee3
// input: apps/web/app/(main)/plan/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/plan/new/page.tsx d594442c0d010c0a690c6d8408d6385818b912cf954e97cdbf47b9f585bbde21
// input: apps/web/app/(main)/plan/page.tsx 624c10daff36ff271983e66392d906d68aca33d7450511df44aeffb05e113a15
// input: apps/web/app/(main)/playground/page.tsx 8d6d70f445a38e2e17b780a63a6cc354a3aed719a3222ee744a6c1c92f40dc4d
// input: apps/web/app/(main)/plaza/[id]/page.tsx c915778c9d6147d55911c436bb54269f1ca42cb4d2c9503b6795c7f36d72f283
// input: apps/web/app/(main)/plaza/new/page.tsx fe421778b9c3a46d20cee6b37209cb7161f8e7ce9bfe8f39222a66a640be3da6
// input: apps/web/app/(main)/plaza/page.tsx 4f6f9ad40fbd773fffeb99a5239f9182e79764eb6b1589bca05b414c3ef720f8
// input: apps/web/app/(main)/plugins/page.tsx a90ae40b85a7f37fbb944f1dd926b13ecc5fe932788b93370ccb69924dbcae29
// input: apps/web/app/(main)/pricing/page.tsx 5e5dea890556bdabeda37bcb60beac95f87c99dd370b9e4cadf1be636f7d6755
// input: apps/web/app/(main)/products/page.tsx c2d683f44fe1bdd7ee3fefc13ffb2fc845fa65d3a6df6c647c478fd6dfbf522e
// input: apps/web/app/(main)/publish/account-pool/page.tsx 7814ee3306403a8d39c2157d4c09235d32ff2b6092ccdbdb3cfcb661e8cc4400
// input: apps/web/app/(main)/publish/accounts/page.tsx 33160a16b302973b25bb321ff30b74e7f77aa99d8057f4991a3fa5bf53bb75e0
// input: apps/web/app/(main)/publish/ai-draft/page.tsx 88c16c3bdb4516eddd973c675b0c1aea142a2a619a30a2b46f9df97291a07848
// input: apps/web/app/(main)/publish/analytics/page.tsx caa3c4508815c6dfa8e180b8d229a683b48cd1687c4ec4e25ec46bf24ce55b95
// input: apps/web/app/(main)/publish/calendar/page.tsx 35b626d295fdf43adbe281947a7184315bcda94a00fb912e9e300e193d505f89
// input: apps/web/app/(main)/publish/history/page.tsx ae4f86e13c3f25796f9d955f8126e52b40c403083231584ed3a1903fd6ec0867
// input: apps/web/app/(main)/publish/monitor/page.tsx f2a6060f680a0666da405af81adca5bd09dd2b67c6e67939540cbad9dd96baeb
// input: apps/web/app/(main)/publish/new/page.tsx 20ccbaee7bda9a16d9833adc63242a1550b02441246f07aac66dc54876242b1a
// input: apps/web/app/(main)/publish/workspace/page.tsx e5bbac4358631ecdd6112abb0623db0f75d753b11fb900b3c0bdfd91cd679021
// input: apps/web/app/(main)/purchase/page.tsx 9b9037ab03cbfdad16c70fbc52f51f7030a69d6b495c8eeb7b35eb5fe0765d5d
// input: apps/web/app/(main)/ranking/page.tsx 0c3dbe7c4c39c1a653242c038e74c219e766dd1354485e58d4a005ba792aafdb
// input: apps/web/app/(main)/rea-capabilities/page.tsx e34580cab1f3e5fb4cf832d14ae85be6fe0f409c555114077991c1f6f37d4e3e
// input: apps/web/app/(main)/recruitment/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/recruitment/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/refund/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/refund/page.tsx b67417fffc4076834032650a6aa627881cacbe878506727c1848acdc8f207be2
// input: apps/web/app/(main)/registry/page.tsx 579e7b77fbf4edad4ff096c077989b62332d2cf98590779f0cd627b6dbc71375
// input: apps/web/app/(main)/remote-terminal/page.tsx ee8094697ac3ce3cad15d3eb5341396b30ad5ac71bd7b1018d016894307666c3
// input: apps/web/app/(main)/remote/page.tsx 2e29ca16fb6934f7251bad4e721f2409b93403a90c889ecceb62ed966b538f43
// input: apps/web/app/(main)/repo-wiki/page.tsx 93e99ad3d7a5c11369c0b6d5f58d6292cdcfda5852cbd6f770eb7ca23fb6a5c8
// input: apps/web/app/(main)/resources/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/resources/affiliates/page.tsx 328a1d143d0a5cfb197748ca15940ceac786a31ad6d511f0bac8caf1ba7cfd3e
// input: apps/web/app/(main)/resources/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/resources/page.tsx d5164e2c53be781753687a66817b0f888a5f75df1a0f357653d52e555344c410
// input: apps/web/app/(main)/rules/page.tsx e8e317da7b0d071e47801e93643768ce86ada82117db965915294c3ce60bee41
// input: apps/web/app/(main)/s/[code]/[[...pagePath]]/page.tsx f2faa58dee17e642711bc6a249c8d6e7e8f6b5bd497ed8798a2b6cf71e39c0e7
// input: apps/web/app/(main)/sag2/page.tsx c0cbceb953439ebe9b84888ff9db1c62ee21c407daadc4e72bc57511ec47eff8
// input: apps/web/app/(main)/schedule/page.tsx 430c7acb21180e6ca0187e3413c5373da6b902270f3eaabe99d624f746f5f53c
// input: apps/web/app/(main)/search/history/page.tsx d3f2486fbd5f6a743dd03a4c5f2a784273c0f89d27a5f0206581d4f9f9158104
// input: apps/web/app/(main)/search/page.tsx 7daadb0bc2f06c6696698a4eb987781a88ebdb78d0b0d2ac2a7c87c4894c4195
// input: apps/web/app/(main)/self-media/koubo/page.tsx a6ea165527470a8025db70c503bccba0ee6e9544b0e3552fd1cc0ed5e6a295ec
// input: apps/web/app/(main)/self-media/wechat/page.tsx 2b7af221126f8f1abde4cf36ad9a61f73ce17ad8a5a6aaee2e50d107bf38428f
// input: apps/web/app/(main)/services/page.tsx b54ca5c46d6700ea0fd78c5cac5efde5d04098a2be51feba7d745667d6dc7c8b
// input: apps/web/app/(main)/settings/account-deletion/page.tsx 1c22ac1376342b05994001c1bb353d92cc42817d6b770b159acef3faa183ed82
// input: apps/web/app/(main)/settings/activity/page.tsx 91b938248a50c7f85bf375a5ce6688671d78d416b45ff5db1352f444c64ea63e
// input: apps/web/app/(main)/settings/agent-security/page.tsx fd62eba71341f5b319aac45955e6fb250f63554b3c6eca9667ec0322835de7e4
// input: apps/web/app/(main)/settings/api-keys/page.tsx a7dbc19c182b692c6afb78b272e168cb450c2233399d9683c5ad41765202f727
// input: apps/web/app/(main)/settings/appearance/page.tsx 9886d765552fb889aad4ceec26ea8bfca87a6b673d53c6c2aa6cad8c8e59d48e
// input: apps/web/app/(main)/settings/authorizations/page.tsx 40a134967e4d0edc1c3917d22904865955a054db79cf3b1cadff72fc1f5582ec
// input: apps/web/app/(main)/settings/billing/page.tsx d27d867b27dbf3f15097bbb922c5121682088bd09f0f59139ea2fbab9d1de40d
// input: apps/web/app/(main)/settings/connected-accounts/page.tsx b4e52eb15f650c5fc8f3911e37a8d41b12c0c31b1448239f7219b76a18d0f148
// input: apps/web/app/(main)/settings/data-export/page.tsx b70de4065c7f325ae1183c236bc7259eb358a79d04acce069a91ed838491b3a7
// input: apps/web/app/(main)/settings/data-rights/page.tsx 5adeddbd1399260970d7895c9e4f2dfafcdd20df9e01c09c4aadffe1d21cbb40
// input: apps/web/app/(main)/settings/devices/page.tsx ca607f1e72302605fa03efcc677e5c12da4fad0b229510dc8c86a498a7e9b04c
// input: apps/web/app/(main)/settings/gateway/page.tsx 4eef35b03c2dbdef89ee8baff5d817d53877f8ba5b13218e177ea03a6fd1049e
// input: apps/web/app/(main)/settings/icp-record/page.tsx 6524629dc5a9d07d534922c7c447a7ad8e5f18f3fcb2540fe5a81bc69c287d4e
// input: apps/web/app/(main)/settings/import/page.tsx ab8eeb6a3e710d100221ab2c7f8ae9ad2652e46e7fe8025e2e2430a84d4c2fb5
// input: apps/web/app/(main)/settings/llm/page.tsx 44e65d6154b30768301dc12175cdd7fd51825dba2744fc4a8035c7ad723db1f9
// input: apps/web/app/(main)/settings/login-security/page.tsx 89b5c5aa008f4af9e00fb586ee2c3649dfbdcc0926c65f0908a2e6311dfba243
// input: apps/web/app/(main)/settings/model-record/page.tsx 3b22aff08cb640bc071cc56645841d003d647d3a8a029956437557631007c23d
// input: apps/web/app/(main)/settings/notifications/page.tsx 8cd79a473d89fa75ce4d09046ef082b92cc40b7640f41504ca1f3611cfec3cbb
// input: apps/web/app/(main)/settings/page.tsx ae53e06606812a78bd23b92aca1645875f05eee03158df5b650064eb48f2580a
// input: apps/web/app/(main)/settings/preferences/page.tsx 53752b98b2fe951040aa5f594b89062db89d7cba834b9485118c93c55d5676a8
// input: apps/web/app/(main)/settings/privacy/page.tsx 811a7492e11c5befb0ad9dba32aa2b02a1dbe54bd417b952415bbb1afe1f1724
// input: apps/web/app/(main)/settings/security-log/page.tsx 870273b68b6396e87540bb193dd26f830bdade04309cfd477f206ee806f2f028
// input: apps/web/app/(main)/settings/tenant-apps/page.tsx 2dde532de519a3d8521ca36aa195921fc940d15db9617d8c45a1827dcac98779
// input: apps/web/app/(main)/settings/usage/page.tsx 07ef54b204561a9c6cda33f325410b673cbf1e4e860c54f13da41b576eaf52d5
// input: apps/web/app/(main)/share/[code]/page.tsx 167c448e4b4a8fc29be5687451d9507f01ee71ce9633cc34fae01875dea45992
// input: apps/web/app/(main)/skills/market/earnings/page.tsx ed2c2d921fdc9b90a69f906826ceb0159a2ffb3744f5dfd917288b0ddc7ad7e5
// input: apps/web/app/(main)/skills/market/page.tsx 7aecaf474e0bb92731cb1895a26fc33e7943ca84baecf8b12041bff7517a750e
// input: apps/web/app/(main)/skills/market/purchases/page.tsx b2390d9ca2261f1aecaf2f6d3e78bd8cbf1e36691f79b4e1f30b3387a194c147
// input: apps/web/app/(main)/spec/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/spec/generate/page.tsx 3a3bbaf8edbafa6e572f664fe9ec0e5e237e5a7feb241002cae38b25b218395b
// input: apps/web/app/(main)/spec/page.tsx b1c2b36ace33262e73ca539eb25441049af5c78bd591b0a2ce76d09e80dd3b02
// input: apps/web/app/(main)/spec/templates/page.tsx f3282599480c275eb848bde5aacc8c3b7d51e7bf641c93bba11d4fcc0cc39e85
// input: apps/web/app/(main)/sponsor/page.tsx 68880f94f6ba6021dd6f4353d3fd40a8b20ed6a6fa2dd24738f63b42aa01a3cd
// input: apps/web/app/(main)/stock/page.tsx f153924c42536f3d6bbee70067872181b68326ce71ca45d4fcf139fffb643063
// input: apps/web/app/(main)/student/certificates/page.tsx 35bd45ca4899ec0cbbfa72ac3996923fe1972329da44d93b9ad4ca0b4311309b
// input: apps/web/app/(main)/student/my-articles/page.tsx cc87141943a13573ea07530e579f669596430d575581727315331937b3d237dd
// input: apps/web/app/(main)/student/my-asks/page.tsx 6d6799dba7e0359f42ac87af8bb327cbe66373cc33bc39b1f997c844644bfdf1
// input: apps/web/app/(main)/student/my-circles/page.tsx 0076eec7b60b66f3dd525ef1939fb2f46b83ce62d5d038e767f8e5b9d9265131
// input: apps/web/app/(main)/student/my-lessons/page.tsx 1971e269cce5a57a7b74c2355c34fbe838a43e893f3430a3664685a0504e53f3
// input: apps/web/app/(main)/student/my-resources/page.tsx bf231e2390f94da00ee59649ed53da2196eb49f5950daa5b70e32dd4a58c9573
// input: apps/web/app/(main)/student/notes/page.tsx 21d90c29f61a5e7185a10e525816102424bb564b8d9183f7e1a7552b810ba6c1
// input: apps/web/app/(main)/student/offline-records/page.tsx 5002a0898f483283ef7cdad00781a7929e9ed2134f5ea2f5b42ff83393c66912
// input: apps/web/app/(main)/student/page.tsx ddf93861c5043eb442931cf658862bc7e71bae1cfa006e7eb6e17dcf731bdb6d
// input: apps/web/app/(main)/student/papers/page.tsx 266cdc41eb51ffa93eb40e6b6125d5229070d851cdcc955ce45f6f1fdde14526
// input: apps/web/app/(main)/student/wrong-book/page.tsx c9fc26c4a47fd9ceb61c6353a4ae3db601a0cff320e1f9e98c08b96f7183fe93
// input: apps/web/app/(main)/subagents/detail/page.tsx 984254f7629aa023a7c03c41296bd1170dd8a986e7d14635b8beb70d4b844a35
// input: apps/web/app/(main)/subagents/dispatch/page.tsx f859d64175f1993f9683305567ef22b0c316800ae18662b648e52a01131f4654
// input: apps/web/app/(main)/subagents/page.tsx 3f75c87641391879d36940a55eba0dcd754cbc2be55680648665cf9e54def7fa
// input: apps/web/app/(main)/subagents/topology/page.tsx 89be08bba1b6f0c0067a69e501d2cb13b85a549c3b3a5e262897ca7117457b36
// input: apps/web/app/(main)/subscriptions/page.tsx 3f9025e33cc27dae85d9ab934f480dcd3aae89efe70352f6eca71e9124d20150
// input: apps/web/app/(main)/super-agent/page.tsx 79ff7e7c90a0d69e0f759b6875dbee45f747e199ba5665918846e39d55e2af30
// input: apps/web/app/(main)/support/page.tsx 277f8ca69451aa38b2a12236c8c5d5fd2fda267ff50576fb1db311d2713f7060
// input: apps/web/app/(main)/tags/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/tags/page.tsx 3bde9a4c74f9d2d5b7c47b12c663ace857f439ffcce3b9936f45fb9161548fc8
// input: apps/web/app/(main)/team-knowledge/page.tsx 4803178f5f5b7088709f655dfa92189fe99589aa987ca4371bf856eb3f86f4f2
// input: apps/web/app/(main)/team-memory/page.tsx 99684edfc3fedfe52c85b3cbdfb43a64c0c6f3fdddece006f364da72bab5566c
// input: apps/web/app/(main)/teams/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/teams/page.tsx 749b2a6d22bb11d7860864eaf0a1d214d80e3b38d7db13bca9c4cc59efb32846
// input: apps/web/app/(main)/tools/exchange-rates/page.tsx 0dd64bbf5a92c82e075163a64b380a6b9c78dec039e2e091c3aced906d9720a3
// input: apps/web/app/(main)/tools/page.tsx 0b4f4e5969682b3d937faf9e271530afcf642b4d11f62bf3ed7a277890a213a2
// input: apps/web/app/(main)/tools/pdf/merge/page.tsx 0b528f23edc11bdb05260a1b441a392e3774e23fcc71e815415f3ae3c4ab11d2
// input: apps/web/app/(main)/tools/pdf/page.tsx e82f5e57e3c59cf5f667dadd75eb4d7776b961632db48a4e4468a917418e728e
// input: apps/web/app/(main)/tools/pdf/split/page.tsx 1b2dfafc19420a596a4a7469ab37e8c3bf856af4cfd47bd239d8bd4b59023b8e
// input: apps/web/app/(main)/tools/pdf/watermark/page.tsx 6b4ac3bc37753606bc47e7aa74e2f51305b65f0391fe22580903cd8eacf47329
// input: apps/web/app/(main)/tools/voice-stt/page.tsx 8dd375ebd74c038a836eaee08b44d976e8ed234984aa2130315ae305201820cd
// input: apps/web/app/(main)/topics/page.tsx 94fb1dcf20a33f70b719ae639fba143c5e1b692d11cd9b733483acb5842f9351
// input: apps/web/app/(main)/traders/page.tsx 89061de0b9ecb3c4646a3cf21a0dfdd4c380f088ec6e7abd6a6fec6f52dd5c13
// input: apps/web/app/(main)/use-cases/ai-design/page.tsx fe912e837200d0ba2f1e41d12521c2e1dad276a24c03f1d2401fa7e45398e956
// input: apps/web/app/(main)/use-cases/ai-edu/page.tsx 4511e9a106bea3d2343e95f18924812a4bb2f84c08ee2255f62a6379353560f1
// input: apps/web/app/(main)/use-cases/ai-marketing/page.tsx 61083d7275ffc0516e3c9264c2631301fc85cc0e9a2edfff43bf65b77f5642c8
// input: apps/web/app/(main)/use-cases/ai-research/page.tsx b250945f19f4419a43a5f77937c12bf7b04d495c04c667fd9694721baa773b70
// input: apps/web/app/(main)/use-cases/ai-translation/page.tsx d5dbda856fe59c391ee7f8ca8397cc384a55c27a77cf20249739c8251dcf9c6f
// input: apps/web/app/(main)/use-cases/code-assistant/page.tsx 82834d61525c2ea679c45b59ad43a3ba5fda0caf0b4c6257211a3738dcbf6f78
// input: apps/web/app/(main)/use-cases/content-generation/page.tsx ef17678ce1e00f8917a9527f0a2fdf61ef18d2cf9fb194c1c6684c91ec327242
// input: apps/web/app/(main)/use-cases/customer-support/page.tsx 51c63f50ce4e85e4ddd7970fcc733e90e6e386f57e6da63a4308a19013219036
// input: apps/web/app/(main)/use-cases/data-analysis/page.tsx 89454f29fca56040d9594f725132b7910e7b787e34fe1608b17c425ba0ec3314
// input: apps/web/app/(main)/use-cases/hr-recruiting/page.tsx abb714fa50c531b47d457afaf30872034cd46385d3d35575afaed210c6dda84d
// input: apps/web/app/(main)/use-cases/it-ops/page.tsx 5376ea07c749e6b4b78fe54b2ef7e64c24b1d46d39488c9865044f1c1698c331
// input: apps/web/app/(main)/use-cases/knowledge-base/page.tsx a3c2d27f0519b37331c0f0604281f085547c71e42d4e94f1e63dd7c073543707
// input: apps/web/app/(main)/use-cases/market-analysis/page.tsx 18d71e9ff385f989a0403ab457501f8b2315851434810b80acdfcd5a50fc4aa4
// input: apps/web/app/(main)/use-cases/page.tsx 963a438b13231d570b067d854f29dee4627cf1c22c26145b46bdf94dfc993a17
// input: apps/web/app/(main)/use-cases/product-analysis/page.tsx c72694a4e30e42daacbfb65c44f9e1fab689762463695080f9a3051714020d6b
// input: apps/web/app/(main)/use-cases/sales/page.tsx 1ae002c3d318b6343826e9a1569133c79cddf17677a44db052cb21d011248e53
// input: apps/web/app/(main)/user/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/user/profile/page.tsx b33b2cc840b833661b6d71ad2d32767ad19742e45a5481286b578dd71f6e5c0e
// input: apps/web/app/(main)/user/qr-code/page.tsx a725faed88547d29e94aeb5c267258d93a86f235973f9e2b5d43ca1de093f72f
// input: apps/web/app/(main)/user/realname/page.tsx ad56d5086fb8f60cf90a81375acad889d9bff53c907dc57156465c640c353fec
// input: apps/web/app/(main)/user/sign-up/page.tsx 524d9239b1c452e1dc955a549959c16b584b8d27e9b5da6390d32040c5663bd9
// input: apps/web/app/(main)/user/subscription/page.tsx 5bff7b8a8b87088c6f7407ce4e19af9ae333027462d7f4835b285121ff4a49a1
// input: apps/web/app/(main)/vip/details/page.tsx 47d356812c1b9b7e655f24a4667a804575da06cf6b5a1c60153cf5f3a037c6e0
// input: apps/web/app/(main)/vip/enterprise/page.tsx e1a244d65dc7d4a6aa831d1334d0a315d58caad7b27102a4ecc31bcba6aef936
// input: apps/web/app/(main)/vip/license/page.tsx 1833886c3723f477b6dadd5216a51aec67525b8812d20a2f41266bea53007e0d
// input: apps/web/app/(main)/vip/page.tsx 3167bed6936d0ba6f7a9ddc3566b2fbce413651c1fbd8f8d73c3aa7f19a19431
// input: apps/web/app/(main)/vip/referral/page.tsx a13c8de4f8b7497a479b6eb4a0a6633a2425bdc131624bee20de0f71450c805e
// input: apps/web/app/(main)/vip/refund/page.tsx f520a49e98b6aaa88f359b828bf368249497b41b09822bc3bd0a114c023744cd
// input: apps/web/app/(main)/voices/page.tsx cc7f39f88abc3acdc7c0d5a89f63bf1091917a8c17dcaa48ff4e87bc6c2dad4f
// input: apps/web/app/(main)/wallet/bank-cards/page.tsx 4f3f26a62458993d3190328c69fda7e0a75efe1430361f98b07c6b205aa1a295
// input: apps/web/app/(main)/wallet/recharge/fail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/wallet/recharge/page.tsx 78bd09112f7458c60f8ba3ffea93cd7512ffa27991e701c4b7a5e1b0cb22722b
// input: apps/web/app/(main)/wallet/recharge/success/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/wallet/withdraw/page.tsx 464b6f4c87efaee5d6343b74d1092f79239467c4c994a90938f91c6cbfc88343
// input: apps/web/app/(main)/wallet/withdraw/records/page.tsx ed2703ca9aab2fd9866d6f2827192f6ab9a0697fb42570736397305f753e9bb6
// input: apps/web/app/(main)/web-tools/page.tsx df255a7b0fd0a3b405a97a3e48aaeef59b8436542d7541848c672d56a95f9a11
// input: apps/web/app/(main)/workflows/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workflows/instances/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workflows/page.tsx a9a2125cd9f588ddfe7994d3714e9d72563d3fe4d5d06de5cad8674546f3f549
// input: apps/web/app/(main)/workspace/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workspace/page.tsx 70e2022494bb1bf6d047d8c115a4e9b264230574177a54245db07532a450a98a
// input: apps/web/app/(main)/workspace/permissions/page.tsx bb34c886e42dd02c657165ed69b2c6317c6bfc2ee9442f46ea3ecc58e8d9b339
// input: apps/web/app/(main)/zh-TW/use-cases/ai-design/page.tsx b9f6145e08ffb2508ec59326f51178841aedd25444337fb929fed511d5b24cc4
// input: apps/web/app/(main)/zh-TW/use-cases/ai-edu/page.tsx 0a2f9bbe7f7b9a146e290ec454b4a6cb3cdca1d8ff7f98831be96e5e6bb6aa0e
// input: apps/web/app/(main)/zh-TW/use-cases/ai-marketing/page.tsx 10b871136782a1006b5e77963692fac719576b35d7b39723a50bef16501e8c3b
// input: apps/web/app/(main)/zh-TW/use-cases/ai-research/page.tsx 0d4ad81477e9279799647d77beaa86e672de86500b7cc1ee5f7442f92dd50cc1
// input: apps/web/app/(main)/zh-TW/use-cases/ai-translation/page.tsx 24c4d7ebd95ca0ce175013fff7538a1aa4cc0ea810574b571d4f36cb0d771243
// input: apps/web/app/(marketing)/page.tsx 74088d1161d184463680c0d55c4f4b61d623a4c80d4a6c3206cf11cf41da5d3d
// input: apps/web/app/browser-pip/page.tsx a698e3124224fcc0ef69cadd6004e91a50090b2ba44a55ed2db654a74810526a
// input: apps/web/app/en/agents/page.tsx bc9c591c469658c84833978e9d13d187d04d13591fc46a4c7c2dc908828c0fab
// input: apps/web/app/en/docs/page.tsx cde27c40206a3c7e81f2662937f2bf6329a4feecc85c8d0b12305abe8c045b2c
// input: apps/web/app/en/models/page.tsx 4a806616c4fdb5dce45dcb83a7f2cc77e5df135ab188dee682a176faeaa5152a
// input: apps/web/app/en/page.tsx 67bed543713a87cc94f82d770881092d3e0441613b3cdec470e279c57bc8ad8c
// input: apps/web/app/en/pricing/page.tsx 1a4b4a49e7f47969505ba9a78f6c75d61befe75db9da9482d8cd203d8add940d
// input: apps/web/app/forbidden/page.tsx 7e66da391b84e4d0d9f04663f7080dd7ac926b44bd5823780a5e3bd88d9d990f
// input: apps/web/app/gen-ui-audit-verify/page.tsx 23578c6aae8c3e37d2d647684a37dffa129e7275846fd5424ea050ff8e43e8b2
// input: apps/web/app/h5/share/[code]/page.tsx 167c448e4b4a8fc29be5687451d9507f01ee71ce9633cc34fae01875dea45992
// input: apps/web/app/login/page.tsx 3f64d0db525b883d412f8b20361a03067da26adac4823aeec328fd0ff74e89b5
// input: apps/web/app/m/master/page.tsx be416414d2346d64869b17b788e6e0984b4acf9d6ef08244d3c7bec1ccdf56ad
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
// generatedAt: 2026-12-18T18:55:50.028Z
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
  { path: '/context-compaction', param: false, group: 'context-compaction' },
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
  { path: '/news/ai-world/create', param: false, group: 'news' },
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
  { path: '/payment', param: false, group: 'payment' },
  { path: '/payment/checkout', param: false, group: 'payment' },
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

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
// sourceCommit: ed8c864468d3a03357e5c2f47022e4277719c5d1
// inputsSha256: fdef06295c09ded9e7c9e3ab9d5e20dda33fa68980474e2725b3e1f2b386f323
// input: apps/web/app/(auth)/apple/callback/page.tsx 89fcde351942f1e6cd19e976c3fec39222e80a77396a1d413d16f450d9f95cd8
// input: apps/web/app/(auth)/callback/page.tsx 5c520fe4b95ed2f55bc6ec9b171f5cdd1deab6834238931021082337e3fc26dd
// input: apps/web/app/(auth)/forgot-password/page.tsx ebf3e4b50c09d9871131b9fbdc5cddb79c0f9c73bc5775c5ce56dd08a0fa2443
// input: apps/web/app/(auth)/google/callback/page.tsx 778afef2ebe7dc574ecbccd2167821beeceafc85382cc082b3f6786d2c6b75be
// input: apps/web/app/(float)/company-float/page.tsx 1515b9021bc311a061e16918b71166f58fb35c5a26f96ee554f4c64e5f095adc
// input: apps/web/app/(float)/master-float/page.tsx db75ed5d8a949fb42faac4bbed14c257ed30bcac8ff5216a858a34b22af45872
// input: apps/web/app/(main)/a2a/page.tsx 71ba277c772cc55b398dd87ae2ffe979e6b79b37310f65bc1dc2bb987605e8b2
// input: apps/web/app/(main)/about/page.tsx e2c2819f124242e0d4e48cfb809c9e76fc2cf39369040d9f8ca6f60c45246666
// input: apps/web/app/(main)/account-pool/page.tsx 8e66f960bc5b52219b46157ca756b92dd6db45a6c2740cb9ac24af624eacd932
// input: apps/web/app/(main)/activities/[slug]/page.tsx d5edce4d9fea817d0ef01c52d6cabc276d819f463e3d377e7b52aa60f3301da8
// input: apps/web/app/(main)/activities/page.tsx 22324d307fa3a97a24be140b04e9238c651c7d4089d0aec9156940fa0ec81290
// input: apps/web/app/(main)/admin/agent-rules/page.tsx efb9885ec44abe4fcff2096c25e7bda5351ba6a009f38cd64b1cd3e04c6162df
// input: apps/web/app/(main)/admin/agents/categories/page.tsx 40e79ce2a97880cba7fcb86ce2876bb939d02ec66fe6bbe19973d8e2fa45a9d1
// input: apps/web/app/(main)/admin/agents/examine/page.tsx df3b9d712d0ef079b5c64c598a040d61412569f93120da402b8df6a1aeeba502
// input: apps/web/app/(main)/admin/agents/page.tsx 41c66d9d207b213e5543b7f675ef4ef72da555e59dde6eba06976ddd8af2b8c2
// input: apps/web/app/(main)/admin/agreements/page.tsx 4d13a8d02a5222972c8cb0e7e1315a0f9de27921a8de2e4d9450b0001631804e
// input: apps/web/app/(main)/admin/ai-cost/page.tsx d50e822b6225d7b14f2080c9f26adf2fe0fea57e17d0488ed57fb873381ec8e8
// input: apps/web/app/(main)/admin/ai-feed/page.tsx 2deef3ecb8b4aa1bd032bbea63b3fd11507f77594c2e7200dc40453f0ac6b562
// input: apps/web/app/(main)/admin/ai-metrics/page.tsx f33337e4310dc1345a4ee22c038c487601b4325c6e4eb958c7053ae70eea9491
// input: apps/web/app/(main)/admin/ai-models/page.tsx b6a0d084ecf4208bac51a36200bbadfe9f1949fa46285e216b1764eb76c63189
// input: apps/web/app/(main)/admin/ai-pricing/page.tsx 285e27eca7982f7be6484f6299519c817de668c6c25efa54fdc5e5929cfe7136
// input: apps/web/app/(main)/admin/ai-skills/page.tsx 777cd72d41b76c4e7a783c569742a1709a6134b3010df3a2e9a1da9cf49c08f4
// input: apps/web/app/(main)/admin/ai-world/sites/page.tsx 2d03b97c64d640f7ac147359bd90629b889563e7448de84eb3e64ecba33a99ee
// input: apps/web/app/(main)/admin/announcements/page.tsx 9ab1cad66d7ce8d6d45e073c286f2631a94dbb96fddbb99de437924cac1e324f
// input: apps/web/app/(main)/admin/articles/page.tsx 9639a243a53ce4d43cc0d7ef781732c2bddb550a1995e866b86b4d4da8b10303
// input: apps/web/app/(main)/admin/asks/page.tsx 6dda07fe161334b88b25f29a91c2f778152af217d7ee0ce82722eedcae87eadc
// input: apps/web/app/(main)/admin/auth-user-vip/page.tsx bfc48e942fb45691b98952ba8cc22bb6f9a392d4d9e97b289785e644c49a73c7
// input: apps/web/app/(main)/admin/backend-health/page.tsx 5f93b2004b3ebd1a394f1cf9813fd8aca6eb4be4c4c84755a3842e8c55c7d1a5
// input: apps/web/app/(main)/admin/backup-jobs/page.tsx b95964dbb8f579863c2d599675721b56d8e44ce65f9658d9447765c1ff3c385a
// input: apps/web/app/(main)/admin/behavior-analytics/page.tsx 857d4e7ec41dfe6377b0a24cff4e68d4530750c734325347f7e8a1e8af79d127
// input: apps/web/app/(main)/admin/behavior/page.tsx 551a14a51ffdf3bf2c9393d068c8943ce7cc8375d42aa09b97a6765dd38062a6
// input: apps/web/app/(main)/admin/bi-dashboard/page.tsx 293a00fac794ec3411ec08ab025aeba3cac64918e2e9ccbfa4b8edb158c2e091
// input: apps/web/app/(main)/admin/carousel/page.tsx 6bd992ff8533550a2ea76306b06b68441949bde164b87b74e254a6b71546c9a0
// input: apps/web/app/(main)/admin/channel-quota/page.tsx bc818b179c4141f01130c013c228749a64e4975ca8dc3f5d78bbcb1d23a3bd77
// input: apps/web/app/(main)/admin/circles/dynamics/page.tsx 2f72d5fdb37fd7f8af350396754181e26d640b200c00ec29f537b8646f201cd2
// input: apps/web/app/(main)/admin/circles/page.tsx d2c30ffd1639511e03a67c3dbb497865b9bd7afe390b92671d8ee62696ca5659
// input: apps/web/app/(main)/admin/comment-logs/page.tsx c6aba4c1ecc6f8d83fea9c88f1fbf16e28b2d91f6c234ae6288dde7fd3e1f23a
// input: apps/web/app/(main)/admin/comments/page.tsx dffdb0f88565603d291f4a7c982e72f253de34586f07a09f84bbad340f470dad
// input: apps/web/app/(main)/admin/configs/page.tsx 14c2ed630bedad87673bd55e74b87c5ccaf170cc5df0fb2a7d9d59685c0d252f
// input: apps/web/app/(main)/admin/crew/[id]/page.tsx 0cb265cf2917bdf5ffcf0ef2ce1a49b6bef705a49958a57159cb48356ded129d
// input: apps/web/app/(main)/admin/customer-service/page.tsx d93c4862486236c1ccf24af37e1544a909aa4c96cf1d7a758cf2f59b1380e4a5
// input: apps/web/app/(main)/admin/demand-audit/[id]/page.tsx 0cb265cf2917bdf5ffcf0ef2ce1a49b6bef705a49958a57159cb48356ded129d
// input: apps/web/app/(main)/admin/demand-audit/page.tsx accbd5bedd8e68d8ec176d580f95303f5c233765bd044a7e66db0ad0ec02627f
// input: apps/web/app/(main)/admin/demand-square/[id]/page.tsx 82495d848e1a2884e2cb3ac06bc1853bbdfb680ac9ae475919d832c25d497443
// input: apps/web/app/(main)/admin/distribution/orders/page.tsx 726c5fe8a37cfaecf1b48eaee50dff39ea16d88178cbc256c2940640d0ffa495
// input: apps/web/app/(main)/admin/distribution/page.tsx d90caf01513fc543afd35c66f1b50d8fbbe88c94a1b951e5e20b0132f558d65e
// input: apps/web/app/(main)/admin/distribution/rules/page.tsx 641ecedd46980d0beec191e663332da916b81809232600ec19b113657c72faca
// input: apps/web/app/(main)/admin/distribution/settlements/page.tsx e56dbd6420302956edde5d581925e66f7ffe9c491d34e59f959d0e4d8e40cdf1
// input: apps/web/app/(main)/admin/downloads/page.tsx 8c1aefc5683cf2f0d2716643b98372d601ca353b827c5f21508f84a0709532dd
// input: apps/web/app/(main)/admin/edu-settings/page.tsx d692ef583c995b06d5fe6feb3944707eb645c0815c02945d59750dd6dbc139ac
// input: apps/web/app/(main)/admin/edu/answer/card/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/answer/online/page.tsx 882f2b2546487317c204c3d49ebaec246491b26f73add0f57e8c3327ea91f333
// input: apps/web/app/(main)/admin/edu/answer/programming/page.tsx 85ec247d2100a02167b2b7279e623d24f9173219264cdc879a7c81b4e4aa9a3d
// input: apps/web/app/(main)/admin/edu/certificate/issued/page.tsx 22c87e08e911e61f661b184e2f8d81bad3965f3b63930ad5ffad5e9b9be5ce51
// input: apps/web/app/(main)/admin/edu/certificate/page.tsx f499295ba5a9c8235afd312f7dccaa0a7b5963c61db03eb9e869c1f3ee18b784
// input: apps/web/app/(main)/admin/edu/certificate/templates/page.tsx 11527669a3a3f0be539728574f727269b7bd6e4fb76f2199715212ae413917d2
// input: apps/web/app/(main)/admin/edu/class/members/page.tsx 5a22fc83d6919bd38c10b4f7e20fc9d1bbf995123784e2c59e26b649757de861
// input: apps/web/app/(main)/admin/edu/class/page.tsx 4cf956d35b2a9d31ca05e5472ee67f5abcf66dcf5b044731915640fb603a6337
// input: apps/web/app/(main)/admin/edu/class/schedule/page.tsx 925389c9d4a15c14e791b9497cc29365e59938448bfbfa2b5ce3f54b65fcfc08
// input: apps/web/app/(main)/admin/edu/course/categories/page.tsx 30e8b220c2245cf560e4788d775ce69f3f4bcab160de6247e9b25239b1e54b26
// input: apps/web/app/(main)/admin/edu/course/chapters/page.tsx ad1264cf8ddaae912f57bab7dff42f6a77014a74dbea4a49ef34aceb12e2a272
// input: apps/web/app/(main)/admin/edu/course/page.tsx ac2cab55ed18eece3a085c79a4cc86c03da586a4f7c70b46be1968716dda1d95
// input: apps/web/app/(main)/admin/edu/course/pay/page.tsx 2d151294b09e8e0d0a56922e2fddf631cc3c0f33180e45f1f865beb21aa57fb4
// input: apps/web/app/(main)/admin/edu/course/trash/page.tsx 8306e54428939d5c52fc3a8aa81dd47598ae4124c9d4ad948328a0201f771ec6
// input: apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx 183f9461c8f515f6d75f5e3134d006432a017596b044406db9bd7a166d0940be
// input: apps/web/app/(main)/admin/edu/exam/categories/page.tsx 0f086ed8f12824a5b18f318e9e5acd7c8e1876a76d458f639cb7119d330fe261
// input: apps/web/app/(main)/admin/edu/exam/grades/page.tsx e6f9a8cf64a79b20b368076f472bb878f162c776833a92d58bff475bc73bbb7c
// input: apps/web/app/(main)/admin/edu/exam/page.tsx b96eb7e142860819bca9e63a638200753fe49e6fbed0cfc20d0ec3378c3073d3
// input: apps/web/app/(main)/admin/edu/exam/questions/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/exam/ranking/page.tsx 279b66ee9f245f983c7f4e8e361aec4fb2b123c3f1bddb2c85089bb4b2494b82
// input: apps/web/app/(main)/admin/edu/exam/records/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/finance/invoices/page.tsx 8dffc1595bb10aba66669d60e7294b5e4ad7639ad428bd72438e15e64c69ade6
// input: apps/web/app/(main)/admin/edu/finance/page.tsx 2182b41ab4186593eb3782faa741642115e21e8c3806687fd14f253f16b3ca6e
// input: apps/web/app/(main)/admin/edu/finance/statistics/page.tsx 3579543432af00e9ac506049b48edfc555c5d127039c1590f937b95b8b7001f7
// input: apps/web/app/(main)/admin/edu/learn/community/page.tsx dda7301e66e46810e4667b4a8f41eeaa38028ffdc011c15a5d41c64c23cd77c7
// input: apps/web/app/(main)/admin/edu/learn/homework/page.tsx 7e9b15b77933a53639ca1e5c8cd73d9185d2506d1411ca8c9485b0fa4dd6e934
// input: apps/web/app/(main)/admin/edu/learn/maps/page.tsx adee243c8b25e187104325e375d09b08a5d4e9e2c596271d11c8b9fa62c3a500
// input: apps/web/app/(main)/admin/edu/learn/materials/page.tsx 09a8526fc4719617614302e8ad4955e44c2949e05a7d12add6a2e8da92d0c9fa
// input: apps/web/app/(main)/admin/edu/learn/page.tsx 3d8fc072a5ed552c6acc10608427508e9e7a573a3f8f6a0d7ccc5896fc6fb44c
// input: apps/web/app/(main)/admin/edu/learn/plan/page.tsx 362d0fa20c440bd7fe3447c9896c1b4d344ec93abe2fac892392ccd24b858376
// input: apps/web/app/(main)/admin/edu/learn/recorded/page.tsx 289b9d7a985c5ca0417ef10a7b39f7b5ff02a8f7af1daaaa3332a64ddb4a6485
// input: apps/web/app/(main)/admin/edu/learn/records/page.tsx d119e8a27f474d6f00db38b7d74880819b452c7e93dca9dc58bfc516c9789a11
// input: apps/web/app/(main)/admin/edu/learn/remind/page.tsx fffee40e0a162f56248ddc1709b853220e7562293450aafc802a250ada37807d
// input: apps/web/app/(main)/admin/edu/learn/signup-batch/page.tsx 9d498e367317b835d574fdfb0bfe55396e2f156c977010bec7e531eb0e1f0a28
// input: apps/web/app/(main)/admin/edu/learn/signup-batchlesson/page.tsx 1900e00dd817070d0b51480a3df2c30fcd57bd6b38a662a84fdecbc51981953b
// input: apps/web/app/(main)/admin/edu/learn/topics/page.tsx 362975b39c3dfbc254cd7712ed8bcf1a42ee66225bac8719c23cb5c5f7b66088
// input: apps/web/app/(main)/admin/edu/page.tsx e07b593c569c009d1d4d6cbc72906b967568e3f6b756878821d2b603b29efd4f
// input: apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx b823506c52280cf3be3e8ee4f7942a1968e42fd75fdaed441904bdcef2e17687
// input: apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx 4f3a4ba1cf88389bd22a24f621f95f501917d675ebab612d56916309615e20d5
// input: apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx 68490a228ed4c26871ea7b13eeefe43a3f059befe556b8c589a03f7a40ac35ce
// input: apps/web/app/(main)/admin/edu/reports/signup/page.tsx 5d94e796ceb4759f3d77a3f859f54954d9ecdf5a19e51213572fc25bc08179f5
// input: apps/web/app/(main)/admin/edu/student/detail/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/student/levels/page.tsx 6f68c32507267076aaf236006cdbd62600a47ff9b8c360ade2bf323388c559a5
// input: apps/web/app/(main)/admin/edu/student/page.tsx d503b8c3a8cf6d49e2a90957b6a08c80b23f640783b7cf632b090bf4a524d36a
// input: apps/web/app/(main)/admin/edu/teacher/detail/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/teacher/page.tsx 405beaf30da8768406c58f8e183089b6a07f3d127c4ecef771f5ae18333ae216
// input: apps/web/app/(main)/admin/edu/teacher/review/page.tsx 7b34441d1eaf6eb960fba3ecb000cbbe5ee95e13386710322f2d162c46364a2b
// input: apps/web/app/(main)/admin/exchange-rates/page.tsx 8594d40dd547b2a072f2fce8ea578c2875a2e040d343cb8e8608f314cdddf188
// input: apps/web/app/(main)/admin/feedbacks/page.tsx 79d7f4d4fe3527d91f857e48530b134e51e5ad65980f10f0a3fc2c5c0ffa38e1
// input: apps/web/app/(main)/admin/fiat-account/page.tsx 0571295a345b60961eb284c9df48c6d1f8a45b67c7a63590b37cbbd22890b55a
// input: apps/web/app/(main)/admin/gen-apps/reports/page.tsx 687be8e1118ef4ffe14106f4bb7cd1c849c898b6c89574393d06786ff0647517
// input: apps/web/app/(main)/admin/gen-ui/ai/page.tsx 3f01b11889a79b8169a55442844a99b6eee0e2a02044bf1905156da8cc52c02f
// input: apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx f6b5de8d4bbaeb3f0157cfb17df5cfb175ec243feb6b09110e89efd035c6e3cb
// input: apps/web/app/(main)/admin/gen-ui/drift/page.tsx 36f4433d0f8e7932193285f351cc8a8cf5ffd01b47efac67d210e30282eeec43
// input: apps/web/app/(main)/admin/gen-ui/page.tsx 231f4c6c935d6087c4591e33461239e260da3281a320ed2117b2d511e2ccd1b9
// input: apps/web/app/(main)/admin/gen-ui/preview/page.tsx 78566ff893d1c74afc1242e195ccd00d72d5a5bebd28ffc41607c15bb2c3416d
// input: apps/web/app/(main)/admin/gen/[specId]/page.tsx fcfeae39099709ac0c473dd4fac693cabfc2be9c7db1824a1a0453d8340c674f
// input: apps/web/app/(main)/admin/hr-approval/page.tsx 766ffdb4dc1e8a05d427cb5d2bf5ef556d02dc3e6dcb73a01ec42b43107e85e8
// input: apps/web/app/(main)/admin/hr-attendance/page.tsx b242f6e7bc3f6e8804fe4a0a1e16be03cf9ad6c260aa254ae40476b535f1012a
// input: apps/web/app/(main)/admin/hr-data/page.tsx 395cefc2d45e20fae78b4fa64320d79d28a51bdb9f4dcbee0fadd060e6399739
// input: apps/web/app/(main)/admin/hr-lifecycle/page.tsx c54f8b4a014a688eaf4e85a0bd9633ff76b66dd5b069a129db40834692777b75
// input: apps/web/app/(main)/admin/i18n-dashboard/compare/page.tsx 9e06c3f51d172bb87c336c5ea60db4c7bec5c12b408cd8cc104eaf90b00a31ea
// input: apps/web/app/(main)/admin/i18n-dashboard/missing/page.tsx 69cb00b6148eef56c21c0c018ed927610e11bdd5749f2c1c7ccc34500cb34033
// input: apps/web/app/(main)/admin/i18n-dashboard/page.tsx 8ef9fdd0d6530665745259d1ef2458d982da31757c825414bb928f509e4e5a21
// input: apps/web/app/(main)/admin/im-channels/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/admin/invoices/applications/page.tsx 8182def5ccd6502422f542bb1da2a5b23bc6f11d302aa22328c94d3e7b7e940f
// input: apps/web/app/(main)/admin/invoices/titles/page.tsx 4a819b0a2f3784f6df4cecd01d5b88e746bb3a223f5fdf7a72aa1c15cf17a5f8
// input: apps/web/app/(main)/admin/live/categories/page.tsx 79a1cc0d600581d79efe1e5eae26dda54b56022bb74b0c14a35dc2d30e72a892
// input: apps/web/app/(main)/admin/live/lecturers/page.tsx 535c7aacaa6da97d647f8c9d9f41e70580ee6e53597e349104010ca7b4c48f7e
// input: apps/web/app/(main)/admin/live/page.tsx d9c214fb45651341663035d9a27cdbc8432f7430da67aa73479adaf94cfc436c
// input: apps/web/app/(main)/admin/logs/page.tsx a08402a6ab077de11152a92ca3821340f4dc9eaef50bb3b3b4a7a27f0ea66549
// input: apps/web/app/(main)/admin/lottery/page.tsx a96b979df64195e8ea0361d26947118ed67bd6c84c439d59e11d102b8ff93630
// input: apps/web/app/(main)/admin/member-groups/page.tsx f8c483f0d056ce518cc883018d3b00cfcccc8c882e947e4ab8ac1f02f42af5ee
// input: apps/web/app/(main)/admin/member/blacklist/page.tsx 5984b83898deadeff73d18ed1bef06c99c3c2762e214742feeb948133a8e0ae5
// input: apps/web/app/(main)/admin/member/companies/page.tsx f38ce5ffe14604eda1ebd983bd4bfd0f5581f7098e94cc086143658d7ff04d26
// input: apps/web/app/(main)/admin/member/company-types/page.tsx 3d9321d97b454defa6a89df1c3efc4863365113ee5bfdd40c74e6c0cd6611d5f
// input: apps/web/app/(main)/admin/member/departments/page.tsx 0c2ea46278ce02a91e598e9b60eaef56b28f9adc01b9967e6ada57d66b4dcee9
// input: apps/web/app/(main)/admin/member/logs/page.tsx 6bb8f9aa7dfc67d2bcc4bfab5de5a936e82371308f8cc6de317e93d76b4fbaf3
// input: apps/web/app/(main)/admin/member/unaudited/page.tsx 4118a478c957c3c3fd6525fe00d461667e2bf64044933f17537daf28c98ff24d
// input: apps/web/app/(main)/admin/members/levels/page.tsx e71828111f436c1880eec0464ad3c6b940017fcad1c0cd0aa2520b255f474cff
// input: apps/web/app/(main)/admin/members/page.tsx 3e2b535f03d4a692eb34f7bb40d5b8e6fa9c9ba4d3c86a65e91817ff24761dc1
// input: apps/web/app/(main)/admin/menu-permission/page.tsx 24837508067b066b17e48285bc722642cb68fa3ffcf54e2597ac2aa4ff669a5c
// input: apps/web/app/(main)/admin/menu/page.tsx d4e1804fb85341c4e3f5184117f7ad5ba4b70639965dd32bdf51d40dd2716d7f
// input: apps/web/app/(main)/admin/meta-learner/page.tsx ebe27443c9f0f591fc825e9fcfa4cd4dd26859d20382495a82e8af56150d4b29
// input: apps/web/app/(main)/admin/model-pricing-console/page.tsx 20e21a670e0ee95d892137697d844ecc00436dd984373ad8cfa9e4eeac8cd925
// input: apps/web/app/(main)/admin/model-pricing/page.tsx 653a8b2ec7f794e87ba2bef28ae91f4e6081f77519b713c9b1166e00d5f822a9
// input: apps/web/app/(main)/admin/monetization/page.tsx 5b9d587574e1c2e2b760a7b1333a497d726644d8f99442f1e9dc3dddecd91a8d
// input: apps/web/app/(main)/admin/monitor/alerts/page.tsx d8955ff63d4adfe90fadfc78cba4348d3b3e81e015809a25a1db48d667ba0558
// input: apps/web/app/(main)/admin/monitor/funnel/page.tsx a6beb3d85fd921d03d90eb5193257dbd0954b247092ad4a79d581730b5c69772
// input: apps/web/app/(main)/admin/monitor/panels/page.tsx 19ad8f4e951c08e5eb8884ce9a565f69dbbe40fbc5d73256a27d934cc1ab3b47
// input: apps/web/app/(main)/admin/news/categories/page.tsx 1d75475391850a660290ffd021ad2a140f4c84a6418ef73a9a9039d5c698e26a
// input: apps/web/app/(main)/admin/news/page.tsx ea248bfcf0e66e9316e4da23831cabbb6c832cdb42dc9b07f895f6d7e00108ac
// input: apps/web/app/(main)/admin/oauth/apps/page.tsx 5eb9e8cc63a3a5bab9ce52f2d4f7e30b20cd5faad7c338c47aa87fdee0309910
// input: apps/web/app/(main)/admin/oauth/audit/page.tsx 58d25e475652af4c29da7f84734a5ef50ce5ef575d98520d8c341cb3b022df01
// input: apps/web/app/(main)/admin/oauth/tokens/page.tsx be8c60fe304628cd1655ef90b958b36227b64cbb6b8c8c4ea9ea9f1bd19e0ee3
// input: apps/web/app/(main)/admin/online-users/page.tsx 5923e28e5c3b5864c36160fec492519def58861f20e9751a604e3d9a01c935b4
// input: apps/web/app/(main)/admin/orders/page.tsx 8f6827007f92fc235e4b24b3676a84b8c37331c1d938e8e08bc2e1439543c34b
// input: apps/web/app/(main)/admin/oss-config/page.tsx 4a9beb6ddc7ae2b2928af740bc2d5cd82990cfe8b044d504f8155c20b847bc76
// input: apps/web/app/(main)/admin/oss/page.tsx e5ee348a067a8eb13b6e490fc3a8b20554e3ee78fb4fa869a2e2c9bf7a71da50
// input: apps/web/app/(main)/admin/page.tsx b226ee2f211cb22ef93439070600d23ec984c6f9461cdb72e9a53681e8277a33
// input: apps/web/app/(main)/admin/point/page.tsx 1d3b25bd6eb46175bc6d36caefeb517654fb813012f22c360eb80cdb0a9ebcf6
// input: apps/web/app/(main)/admin/point/records/page.tsx 6f2840ba178ebd44b4b54e81a4773a9dd6252f34305f3aa8885678c3416b414d
// input: apps/web/app/(main)/admin/point/rules/page.tsx 326830a482524ff38f54fae96c3aa2d18d572f3ba32dd0c8432fc09091525642
// input: apps/web/app/(main)/admin/points-mall/page.tsx 7dffc99d4b703e1e797f5f2a03090efffe40083673ff5aaf277e1cc9bb931514
// input: apps/web/app/(main)/admin/post/page.tsx 3881e01a1f0a4ce60217b7edad940cad9837eaef67c6eab052b7f0eadcb262fb
// input: apps/web/app/(main)/admin/private-letters/page.tsx d6653c48b2b37b0e14660ba07ae8327f230757723446dccb583d1ca68cd47fc4
// input: apps/web/app/(main)/admin/promotion-rule/page.tsx a49d4f3aa0e7a9ddf1265f68e47582b364273d015886221ec7a17ddb9267160a
// input: apps/web/app/(main)/admin/providers-health/page.tsx d04f85ca59dc403ea5c10e151aa05a3b8ea5fb0d7ac7225428fd5bedab743034
// input: apps/web/app/(main)/admin/refund/[id]/page.tsx 0cb265cf2917bdf5ffcf0ef2ce1a49b6bef705a49958a57159cb48356ded129d
// input: apps/web/app/(main)/admin/refund/page.tsx 80cc2cd9ab8347e95a59b7648f8954c7a28c623747a90337e283fb20ab382553
// input: apps/web/app/(main)/admin/relay-param-ops/page.tsx 619f90279d0c5b7722bb37b130b6ca4460ea6a6c110166d009ae667c2398d92a
// input: apps/web/app/(main)/admin/relay/account-pool/page.tsx 1292598157af0d92b6c86456a3534dc5041f737d06324d85d14e8ec3b603e618
// input: apps/web/app/(main)/admin/relay/alert-rules/page.tsx a3adeaff2765909f04868932798092a7416d90d9ef93e1928aecdbbdd2133b56
// input: apps/web/app/(main)/admin/relay/auth-sessions/page.tsx 5811df987704cbe51c09c085542a5c464a50c374d9d7e4f74e74a3868fe111bf
// input: apps/web/app/(main)/admin/relay/capacity/page.tsx e7febd454bfcd1fce88f4a09768cac2587eab575e6a2b2029452ae8b69b542cc
// input: apps/web/app/(main)/admin/relay/channels/page.tsx e34ac71aadbf32d696d26e08011cb26be9c962154d94370f63540ee2592e3e3d
// input: apps/web/app/(main)/admin/relay/data-management/page.tsx dc5698237c6964fb87a1554913efc909905de20196ad324a641730867f98375e
// input: apps/web/app/(main)/admin/relay/discovery/page.tsx dedf6a45e87231173a76b8571b4bebbcf3da4364e7157707927ae95f84b6dd49
// input: apps/web/app/(main)/admin/relay/enterprise/page.tsx 694da7fddb5baa916f7bb8fa14ab699794e140ccc5437fd992dc881eb59cc9c0
// input: apps/web/app/(main)/admin/relay/error-rules/page.tsx 2a2b7f107e4cef8b5fe27e5a390cfadd69fec60c3480f1b9a23991147dfcdc56
// input: apps/web/app/(main)/admin/relay/insights/page.tsx df395f70df1b60a5463cadcde59ec99a4fa2eec06dbf2aafc04f79ee4b29b651
// input: apps/web/app/(main)/admin/relay/key-pool/page.tsx 4318332a0b89b534fba427853ea4c2ec77f6f9bfcbd4c4b62061942fb0001d73
// input: apps/web/app/(main)/admin/relay/key-scheduling/page.tsx c287a13b2f3c457e1f904f10fb2dbf1d738a221f8dee72156b08ab7cd2bc991e
// input: apps/web/app/(main)/admin/relay/logs/page.tsx 1fe1fc5711f2f5efcb5f9ade805939809ce4d6db90dc47707be5c269af1716b3
// input: apps/web/app/(main)/admin/relay/models/page.tsx c3771e83b0eeb96fdc0601982ecedfc26168eff3d68622695cf84d44e77fdafa
// input: apps/web/app/(main)/admin/relay/overview/page.tsx 82c5a90cf658e3933df16764d8a5b1434bec141da15a9c41645f9218189dc839
// input: apps/web/app/(main)/admin/relay/page.tsx 63361c68bfb478c05e53a4745c7998e7eac688ee3be6850551d323dc4e63b97c
// input: apps/web/app/(main)/admin/relay/peak-pricing/page.tsx a3c627114562ec2c2f27983016c63c799223c6cbb6e565188edc950255316fc7
// input: apps/web/app/(main)/admin/relay/plugins/page.tsx feea91a05526fa3d7b5007ff1cceff42e72de28b009dd4c6cc3ebb0d38ede832
// input: apps/web/app/(main)/admin/relay/prompt-audit/page.tsx 8c39812e8239812b7245652bbf004fef94bed7231095eed9a0645822c7f65f5a
// input: apps/web/app/(main)/admin/relay/tasks/page.tsx f832c3c1592813221a4371b0327a7199558b297624c3c40d96e04f611146419a
// input: apps/web/app/(main)/admin/relay/user-attributes/page.tsx 26f4267c968dc7e13af2eb9a5b90b34e3ce14e3126cbcec8a0198a1eb6be3a61
// input: apps/web/app/(main)/admin/resources/categories/page.tsx 5af796cf40f01c11940a753a905928e27857f80e742a562ebeba8bea6a6c9f79
// input: apps/web/app/(main)/admin/resources/page.tsx 99fb85475cdaab69ea54091839e80643d4e288142f1c55e41da3646f0511f852
// input: apps/web/app/(main)/admin/resources/product-categories/page.tsx 0e9c8d31b022264bd6d4f30b67c57feb360afbefb3ebdf04a75a81134f32ccfb
// input: apps/web/app/(main)/admin/resources/products/page.tsx 7e70651f4646a00425a50201b775e24a9b4235083c9fa6e794576befdd87c834
// input: apps/web/app/(main)/admin/resources/tags/page.tsx 4caad7715a55ba2214f38933a30b6dd105b743780df415e274789c980deff6f6
// input: apps/web/app/(main)/admin/revenue-stat/page.tsx b8090014bec0c04f8a27cdf31556f4b5f888fbe3bec99632150619e3b3c3ae0b
// input: apps/web/app/(main)/admin/saas/[slug]/backups/page.tsx e394c8a9eb2d1a085d2024a824e0d34a06d1755a16a9c21b031c7e631cbbe126
// input: apps/web/app/(main)/admin/saas/[slug]/page.tsx e394c8a9eb2d1a085d2024a824e0d34a06d1755a16a9c21b031c7e631cbbe126
// input: apps/web/app/(main)/admin/saas/certificates/page.tsx b2b54a03858271640c079564dda5efe8ae367aeeec847be69513e312e5f77008
// input: apps/web/app/(main)/admin/saas/metrics/page.tsx 0c3da0c528c5a8f6c7b4a2f98e3467b4ae7ed1d142082091b4b1eeecf8f92e64
// input: apps/web/app/(main)/admin/saas/page.tsx 311e787af030a2b1ef5406f6a4497782bda7a59f687e643fd52e64136e7a16c8
// input: apps/web/app/(main)/admin/schedule/logs/page.tsx ba42442a380085cbd1985c8aaf4fe031c8eaa056b252cdabeccfd816f451d9a7
// input: apps/web/app/(main)/admin/schedule/page.tsx 8e869229dfda6649044b76b561a6ba15005f63b36fc3c7e618e69ee483560150
// input: apps/web/app/(main)/admin/search-hot-words/page.tsx 54a926a84f393ea73e66e2723c04bd4ae7a8919bbfa6bca420daf55cbf768230
// input: apps/web/app/(main)/admin/security/anomalies/page.tsx 5d9e55eb5eec43dc7280b8a66bed3e0af0dcd09c68e6aea14ae82e2f027460c6
// input: apps/web/app/(main)/admin/security/ip-reputation/page.tsx eaaeec4a958eea9bd762d3ff769b08f9aebfbef433a90db45f309d8674763c63
// input: apps/web/app/(main)/admin/security/threat-dashboard/page.tsx 22c7d6df713a2e5c32e21fc4ff12a96185cf77f2d00fb4eeb764eca711ff1921
// input: apps/web/app/(main)/admin/sensitive-word/page.tsx 2058f05b965f690fabcab5d25db012ce497c4cf96d27cb0c666e9f2ede7ccfc5
// input: apps/web/app/(main)/admin/shop/withdrawals/page.tsx d6408d6e4ad1970992a07e4d6cce521472ef774fd68ffc991b94de55c811189a
// input: apps/web/app/(main)/admin/signin-rule/page.tsx 0855fc90501027ba5a01c5dd53552a0a39d801ff52e3d46248584ace0289023c
// input: apps/web/app/(main)/admin/site-map/page.tsx 9b45c530f11a918ebdfa2c10c29467eaac495821db2afb82c5f178fdf6c4fc62
// input: apps/web/app/(main)/admin/sms-receive/page.tsx 90b3452e985a8044d05dce89c45b7fea199344459b36364bf52ba5cd5ac6bb65
// input: apps/web/app/(main)/admin/sms/operations/page.tsx 92b943cc8da82fbcba47bb688f4b6f45c5528072bdf879b1f7b795f7d7aedde7
// input: apps/web/app/(main)/admin/sms/page.tsx 92553808e4ba86b252ee9f4bf370352c46ae6f849c315bc5abc307c09335e650
// input: apps/web/app/(main)/admin/social-insurance/page.tsx 7b2e0a6383b715421479706f151119f0598a7e9f4f9e041c5bfb3502ac055cf4
// input: apps/web/app/(main)/admin/statistics/page.tsx fc77d0f3a52d2db09931809efca288058dc1b462333e81795c6e30575a689bc3
// input: apps/web/app/(main)/admin/system/login-logs/page.tsx 83c28189ca3e508f97b5383a7d98743179055798af38f306f269001e070c923d
// input: apps/web/app/(main)/admin/system/operation-logs/page.tsx 318ff98bf651d10c6b3a3297bd7f75647a461883ac1b287f6960837d225470a1
// input: apps/web/app/(main)/admin/tags/page.tsx 1ea8214d8e47c0d4240b145ea778f5caf90f10491685c0e9a1f0d11c155e7717
// input: apps/web/app/(main)/admin/tax-session/page.tsx 866f5126af69dea77808e361512d01a09d2ece575a7a8d71f31f13e4b8003c78
// input: apps/web/app/(main)/admin/tax/page.tsx 5e41e6aa0e0dce0b8e90053849b101bd6ace216fb1bc57f0fe6ef36e19bdeae7
// input: apps/web/app/(main)/admin/theme/assets/page.tsx c3273e5b39a88b4bf93497ae69abe80cf8f4f4c2037a534f55fa469c5d8a7832
// input: apps/web/app/(main)/admin/theme/colors/page.tsx 3fc14546cda4621794bcefa2407738d1e71fa8429b4e4914dbdfe39ac89e2cc5
// input: apps/web/app/(main)/admin/theme/create/page.tsx 0a8a0fd3d5af141404802bac05dd19cab1ca53ee04094578ec9bad9e75182285
// input: apps/web/app/(main)/admin/theme/dark-mode/page.tsx 53a274b1ec49222a5d9b4ab2b8961bda5b42e533d7bc21ecfb6a51cdcae04593
// input: apps/web/app/(main)/admin/theme/edit/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/admin/theme/export/page.tsx e4110135c8b264932914d14584f6194db5eaeacef5c7e4d57de736bd0b497882
// input: apps/web/app/(main)/admin/theme/fonts/page.tsx ebc799e68d31a8dfed43d8f65a1fa0edd2a99bb794e934a0d2a5dd437c2b27b3
// input: apps/web/app/(main)/admin/theme/page.tsx c1d673dd8ead290f6a433424e8561c0521ab08ca94b3544f5490505d2b875a1b
// input: apps/web/app/(main)/admin/theme/presets/page.tsx 11a738e373a6405e3b07a18292376fcba67db844b11479de0cb2509d1800f494
// input: apps/web/app/(main)/admin/ticket-reply/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/ticket/page.tsx 90a2a23f0772c804378dd647aa6c412f8f6b6c70d2cb01b1178d7f1583e9ea8b
// input: apps/web/app/(main)/admin/tool/gen/page.tsx bc40677a722a39d20f034e22da98bf888af5a49ef79e8eff997a0e7f3129fccd
// input: apps/web/app/(main)/admin/topup-config/page.tsx 86e1a2ed96db124702b486933789c26721c3f4a65d796a5716b319d7048951e0
// input: apps/web/app/(main)/admin/unauthorized/page.tsx 17e60967c96e752ff19c0ed8f31cdd436f33cedb2c358fe0658caf255077baed
// input: apps/web/app/(main)/admin/user-margin/page.tsx e0690657eb2192386f6dec8949001d112a9f526682cccca4eef4a3e5dc929585
// input: apps/web/app/(main)/admin/user-stat/page.tsx 4807b7ea44569069bc8c09c0c140e4e09bdabba6bef9ba274ff8541c802126f8
// input: apps/web/app/(main)/admin/users/page.tsx 410ff1bb10898a4ab38486157fffdbc73a8b75aaeb24d5b295ddff9f0c24c9e4
// input: apps/web/app/(main)/admin/video-logs/page.tsx eda2d8ec4cbf265ab0ef410cb8ce5c766d490f14b488be0471f95d84425c73f6
// input: apps/web/app/(main)/admin/vip-enterprise-leads/page.tsx debe32dd23dcbeeff07ebeac47bfa8acca8447dfcd5d422cbf4b67c9916d6e03
// input: apps/web/app/(main)/admin/vip-funnel/page.tsx fde06bfbed5a99bbeb8e20860087042fbead4e7fc16250a6c8a98d2dde638c57
// input: apps/web/app/(main)/admin/visit-tracking/page.tsx 05c43bfc56c0cb7cccc4f47beafe19925db118e68c31ddbf3e2e26446f6c0a28
// input: apps/web/app/(main)/admin/visit-trend/page.tsx f2a4038d7ccfff6d2f492588ccb2e22f38f91a855e4832d85265248ae3596eb0
// input: apps/web/app/(main)/admin/wechat-hub/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/admin/workflows/page.tsx d6b6b71efd21c48ee4ed9ca21b6ec47a525dbb819d9665062fb4f1df24b3c799
// input: apps/web/app/(main)/agent-canvas/page.tsx fa0fee8333bbd6d650a1a7f297700993d52a00930f509f5f40dc00c7b8579889
// input: apps/web/app/(main)/agent-kanban/page.tsx 407708aa64c2e3312a29b075597f5186a32517d3c250659b2a5c20e08839af12
// input: apps/web/app/(main)/agent-plan/page.tsx b9bfb43736fa7955ec0aef8ff68c5bf1122fd3eedbe520f3e5adac1361974473
// input: apps/web/app/(main)/agent-plan/progress/page.tsx 7edc8a2b9d9d1d006f17af5391ca0c02d837d032ce71c2d7b17089acb520f048
// input: apps/web/app/(main)/agent-runtime/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/agent-timeline/page.tsx 9d5558ea95a275e530946439ba55ed66a608e478300059ab9d6d686bc69d32a6
// input: apps/web/app/(main)/agent-workbench/page.tsx 516d92d41e47b356f247156d78cf491595568f8baf8133636a16a80cd8dacd91
// input: apps/web/app/(main)/agents/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/agents/categories/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/agents/categories/page.tsx be95135a2807a4bbf415b39c909e3b686d02141375f2bb7c7a42cd548201ac40
// input: apps/web/app/(main)/agents/create/page.tsx d0a43b5557a48fbeb58d26258367aac9d24113b87d2404999f951a43ff62677b
// input: apps/web/app/(main)/agents/edit/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/agents/featured/page.tsx 9488af9e41f16d9003d2c8e74359a758f767acbc66cf34e0142009a78d213273
// input: apps/web/app/(main)/agents/my/page.tsx 123357fdef1b778a64c81c2766eaf3b592a6674d5c3e46a1c61de2cc94792268
// input: apps/web/app/(main)/agents/page.tsx cd9616ac434dc313a8884542ac52663afa5bb2ec6a6e5968ec5caa9f7527f668
// input: apps/web/app/(main)/agents/stats/page.tsx f675dc2c07cf47d85698073c72702703dc118bcb452bb2af82ab53ba3c053428
// input: apps/web/app/(main)/agreement/[type]/page.tsx b167330246e0fd2998b8edcb706edce7a077fe2ad3c3f343554bc7921ddc8472
// input: apps/web/app/(main)/ai-career/page.tsx 6ec5200dadd6d49000232e0e85985f2f75df118f385b62d1efa0b2294814ac06
// input: apps/web/app/(main)/ai-generation/page.tsx df2762339285f36369239c3830e3325890ed53a1089c47bbd65aaac11ad27002
// input: apps/web/app/(main)/ai-generation/video-tasks/page.tsx 1127041208ed5ccaa452cdad1e26e0e7211786edbd803da8c8532b75eb387760
// input: apps/web/app/(main)/ai-skills/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/ai-skills/page.tsx e555e67eebda0e8e015989867df1e4da462aedcbec47e9798b165c5a5a9ba1bd
// input: apps/web/app/(main)/all/page.tsx 87aab72500d3c331fe9db030f1144bdf1792caf28783646b2fc30fba50f3873a
// input: apps/web/app/(main)/app-permissions/page.tsx 2c545a93b76c0a231440ba9d43ac6df057141d2d5a65d84d24fda2960df77915
// input: apps/web/app/(main)/app-square/authors/[userId]/page.tsx 72b0194f337be5c3c41fa5b40737bcb37273ab190a1deaec154bda3cd81d52e0
// input: apps/web/app/(main)/app-square/page.tsx 61c4fed1d8659dce6ac04946697871839f0cdddf7c38cee074ca778e883fbcf6
// input: apps/web/app/(main)/apps/[appId]/[[...pagePath]]/page.tsx 51e6441077a94791443a15ce0ee99a55d93473eb09ba98b3863723e63709cc68
// input: apps/web/app/(main)/apps/[appId]/data/[collectionKey]/page.tsx 8da8c36e7c203f3f26b22c62ebaa55a0655cc13a84171a63400ded466c3ffc08
// input: apps/web/app/(main)/apps/[appId]/settings/page.tsx 2ea874370d8dfd3dd39488b7c12498176184a924d660e39ff6c2fa8aeb3a18d8
// input: apps/web/app/(main)/apps/page.tsx c0d87df9773b722e6bc6616cd418f79d79b28f50dd66d59d9caad0d67de6f8e7
// input: apps/web/app/(main)/artifacts/page.tsx aea2d26992af171a019ca26e312a558e8640c3977f273b25d091b90f345961ed
// input: apps/web/app/(main)/assets/bank-cards/page.tsx 74c9aaa09a14a5438043ce71064607b27ce7f79d0186d1169262d86ab0ca785f
// input: apps/web/app/(main)/assets/page.tsx 3937cf2968789d03b4c563990bd191868d5507fc00ea09e608bb3a9193174297
// input: apps/web/app/(main)/assets/recharge/fail/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/assets/recharge/success/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/automations/page.tsx 8a07b85e4630bb7b4aea70e59abb60a578cc2b9b1e4ae8f019c0e80bb3058ba1
// input: apps/web/app/(main)/available-channels/page.tsx d0f2f3006c18ddbf8bf97b97786b224e4c3135e7f33d9642a33df88d92c92eae
// input: apps/web/app/(main)/business-card/edit/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/business-card/favorites/page.tsx e865fb2d80e57c74a54218de15ddb9510e878aa9d23d9c8da66d6e972c225038
// input: apps/web/app/(main)/business-card/page.tsx 8dbfc1d2976eafb0f8f6778e780b48cd148f8d4c0a9e17d616cb0f7581f1d736
// input: apps/web/app/(main)/business-card/share/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/business-license/page.tsx 07762a31c5107aee9e1c2719431f4c1891fa97fdaca9c1bf09d83e9bc485cae4
// input: apps/web/app/(main)/capability-apps/[id]/page.tsx a9b16b439a0d9227f3391b8c7929f6be4118d06f25a8930be5afaf8b58e5d841
// input: apps/web/app/(main)/capability-market/page.tsx 9e72a46e17130d69a5d772c8a7b7d4f3e38888208ab2c0b0ece1fcbec1f5928c
// input: apps/web/app/(main)/carte/page.tsx 7294e8e110049417bfe632aa4614b0739dec5679a0a12213771e238015175d0e
// input: apps/web/app/(main)/certificate/[id]/page.tsx 9c30117531e359a5276310ecaf444f92e020a9a262a1c6998eb50dc4e59b565a
// input: apps/web/app/(main)/certificate/download/page.tsx 81e77aea3f37e4d40df4ff2d80de2fa7d22226cc6b804a7ed0d20c4057429f82
// input: apps/web/app/(main)/certificate/verify/page.tsx 3a76a90b9ea291c222719062f2de98362560918faa89652307bdfd6c153a67be
// input: apps/web/app/(main)/channel-status/page.tsx cd96a600eeba925827c9f73793fb4458e3585216ee01365efaf23e47378b5319
// input: apps/web/app/(main)/chat/favorites/page.tsx 813586e9e448037b9614b0da047b29d38b0a2de17192c725c53f3e69a49f438e
// input: apps/web/app/(main)/chat/history/page.tsx db9f9943996ecc0032444de93bc43cf27082d46b5e5467ea3fd67dfc5aaa3a6f
// input: apps/web/app/(main)/chat/page.tsx 63e83be49a67272836b1e3bfd75b81405366b79b837eef7e60cd5ca2c7fcd87a
// input: apps/web/app/(main)/chat/settings/page.tsx 6d5cadd3d06751da105e9a6e3d858242baf3e1c71b2b860b9109f0ab61d498f1
// input: apps/web/app/(main)/chat/share/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/chat/templates/page.tsx b55bd7afb9bc9ef0c45311148ae0760e150c0261d649b013d0c7a6d46138d653
// input: apps/web/app/(main)/chat/workbench/page.tsx 9b48b2e08f11da8c24b76650cd9c26cf77eeeb2f73edaef46416571b950019b1
// input: apps/web/app/(main)/checkin/page.tsx f0c0eaa7f86f2b472e0bb5f49d5633ff439cbced70506b3ff6cbf007c6cae4d6
// input: apps/web/app/(main)/cloud-run/page.tsx e6f22a953aae6ac6ad39b9df8b7d24e1d631936757e87e9e2c63808212c108cd
// input: apps/web/app/(main)/comments/page.tsx a756ad1153542ae9bb135279177d04f1acc0c14135959cecb8bd2d3fe89d5bff
// input: apps/web/app/(main)/commission/plan/page.tsx 02c3e2b3668d95f72ad140cd60788c1aaedaf7cd4b2ae507394afd0b6162b355
// input: apps/web/app/(main)/community/asks/[id]/page.tsx ae07c2530e2b3163778de9d7e0f3acad325e6ec63566770eb3484091995884f8
// input: apps/web/app/(main)/community/asks/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/community/asks/edit/page.tsx 98ea9b94392eb865fd1ecd9169e4f33eee9f42f19f841a242a23042712c5a450
// input: apps/web/app/(main)/community/asks/page.tsx 683fcbd0b8e25fd82a6701804d543cc4a75d25978815fdefed7eaf753d1cbdf3
// input: apps/web/app/(main)/community/circles/[id]/page.tsx 59f3a0273b768a8634bacebdf996eefb58187421ca276bab19aa71cda4aca08c
// input: apps/web/app/(main)/community/circles/create/page.tsx 168b04f8fc31ecdbd102a67301d2969b94cc7df20e8e7fbea1bda46bb880c819
// input: apps/web/app/(main)/community/circles/page.tsx c46b96eac6113fcada8b9f05c88fe1896f2c5fb4a4978998e6c8430bc8b0e28e
// input: apps/web/app/(main)/community/circles/post/page.tsx deb9394fdba70d6fb454b7767b6ba5806d7e03ca784ff782e12f83d9a2874076
// input: apps/web/app/(main)/community/circles/posts/[id]/page.tsx 99b7b73d7f8b84763132ecc12d3e78e73a1e95b1d48992e439511a13ebcb0556
// input: apps/web/app/(main)/community/page.tsx 9e6de61a0d986faf2d1a5622a6236c28d5241cd18358d75399be1519d0b2ec26
// input: apps/web/app/(main)/community/plaza/[id]/page.tsx 8c7a9741e84d865f3b9388bf160e861a3eb86cba0e5e871030c7b3c8498559c8
// input: apps/web/app/(main)/community/plaza/new/page.tsx 136ece2eea383cd0db082f019826d942924faebffefcc85d729deecfb2cf8c0a
// input: apps/web/app/(main)/community/plaza/page.tsx c3a4af22888597878533e24c3bda3e6bb6e146218ce42bb1e6c1ae627641a964
// input: apps/web/app/(main)/company/capabilities/page.tsx e3c93f58c5d0c2c4306e0bd2e92f1d8880dc23e7f785dfe04219983732e37db3
// input: apps/web/app/(main)/company/departments/[dept]/page.tsx 626f5725fcddcc80a817e0f19650eb4d5a19f032ff4aceed4a2576bd4eaca41e
// input: apps/web/app/(main)/company/page.tsx 220b3b9b18996fa7b07c4745f3608edede4b0b9beeace1975bd5c0271b3e2924
// input: apps/web/app/(main)/compare/ihui-vs-autogen/page.tsx 0e1338cea64c10a56392feb7b1cec1a3f4fc9d60db45172738f86428739a6bb4
// input: apps/web/app/(main)/compare/ihui-vs-bolt-new/page.tsx daece5b11c11cf6d081635755587fea559a90b7e7ef04496cddf7e6bc35fb9f8
// input: apps/web/app/(main)/compare/ihui-vs-claude-code/page.tsx c8b2e3b0df1ea9fa04368ce9a78450e973087a4fbbafbb6c512e8dfae7da8008
// input: apps/web/app/(main)/compare/ihui-vs-copilot-studio/page.tsx fd72f23b1e7b94e83ccd98c96d21b528e6561cefe21e2fc4da40540c267d7660
// input: apps/web/app/(main)/compare/ihui-vs-crewai/page.tsx d51a2eb43dc9b5e1be2dbf85035bc1c616f56fe2073ed69e95397c5290a81e21
// input: apps/web/app/(main)/compare/ihui-vs-cursor/page.tsx 5b43606ddd7f4e7841c1e221ba63a38287cf11d1f07994c147eeb9fe8bbf5087
// input: apps/web/app/(main)/compare/ihui-vs-deepseek-platform/page.tsx 45cf0d0a907bf3f7d92afefdc6414f8baea73ff4466e8c590296b1eed7b0fb01
// input: apps/web/app/(main)/compare/ihui-vs-devin/page.tsx a66b74143244bca040e533c5f1b5c85892a2e436e881e676a6cb2ed93273ab13
// input: apps/web/app/(main)/compare/ihui-vs-dify/page.tsx d803a1929f987df481dc81e1bc54d491b3a1cf65953f82e6aefcf5e56f2154d2
// input: apps/web/app/(main)/compare/ihui-vs-doubao/page.tsx 42d86816bce1697e485e68a3810adca033841458bcd812f5983aa3d361462427
// input: apps/web/app/(main)/compare/ihui-vs-ernie/page.tsx e44f14e46d9dfc36285ec253654229d8c41a388df585eaac6047f712a3aed87c
// input: apps/web/app/(main)/compare/ihui-vs-fastgpt/page.tsx 64a0c012ec0320fc655f2ba811439c70aac6c162a3b8a1c6e6a0582f87af77ba
// input: apps/web/app/(main)/compare/ihui-vs-flowise/page.tsx 34ba37b4f26ad274670bf59f8aeb8b86c650849802d97882e0bb3d03d0825d01
// input: apps/web/app/(main)/compare/ihui-vs-github-copilot/page.tsx 63fd583e0a96eea6af5a2f2b5511717acdc76a0af79a77e4a630005c211fdbb7
// input: apps/web/app/(main)/compare/ihui-vs-kimi-platform/page.tsx 246512f03874fac183f89f4ddf3a40d16761a82a6e7917f72336a2363d855763
// input: apps/web/app/(main)/compare/ihui-vs-langchain/page.tsx 5d2d3883147e9ab0cbe17147f37a58611292910a2c83d659995a73e337df43b1
// input: apps/web/app/(main)/compare/ihui-vs-llamaindex/page.tsx 759d3a321bd14e8a3602dd7daca14019a3d0bc052d73254f8b7a23782983e7bb
// input: apps/web/app/(main)/compare/ihui-vs-lovable/page.tsx 1df45b84ef9f560a03181128d0e1358100eff46d68e9806c48021280cd18e202
// input: apps/web/app/(main)/compare/ihui-vs-make/page.tsx c04f02956e0f791a7486d95573e836fd89cfa4eeb4e3ae7bbf65ba87820de258
// input: apps/web/app/(main)/compare/ihui-vs-manus/page.tsx 06ef363d0949361fb60267cf191bbf0d1af1914d15a757741266682b7d63fd21
// input: apps/web/app/(main)/compare/ihui-vs-minimax/page.tsx ba6d9a01e4687c56b925ade8c83a07fe5fde9bd89392ba2b2f1e4d8bcdef5ba4
// input: apps/web/app/(main)/compare/ihui-vs-openai-agent/page.tsx c6fad2d41414b1b8ff4761e294eb35e447dc8a1a8570bc7deeb2dd333e719e4a
// input: apps/web/app/(main)/compare/ihui-vs-qwen-platform/page.tsx 9a0b97e1908fbcb278bcffff77bae2e2b8ef3dc04c3a3f855e3b975624ce24dc
// input: apps/web/app/(main)/compare/ihui-vs-relevance-ai/page.tsx 2233600b06b689d5eb28af5c4ae07858f0c9bd9a2ec4ffe961ae79c06cf2a2d1
// input: apps/web/app/(main)/compare/ihui-vs-replit-agent/page.tsx e2f82b0e7660329ac7444fe159c12f2e50b9400abfc0a9792192ac2b988fdf0a
// input: apps/web/app/(main)/compare/ihui-vs-spark/page.tsx 73c7b35b30c5e7b5c4a2d16b4aa9cd4f0756ce05275c5d3184ed4fbbd0263dc1
// input: apps/web/app/(main)/compare/ihui-vs-stack-ai/page.tsx 64b21b8d0b84ef8c917209f31eb7abe9df815aea7377c2e5bd71a63fc43816c0
// input: apps/web/app/(main)/compare/ihui-vs-typebot/page.tsx a8a8bc92eb9a00668a52eaff80f9cf2b2de61487ba2ed8d380edc24e1aa44617
// input: apps/web/app/(main)/compare/ihui-vs-v0-dev/page.tsx c237b2b3806a617187aca99d18f8a57f0ed0fab5bae19ee61007c6670d33e86e
// input: apps/web/app/(main)/compare/ihui-vs-voiceflow/page.tsx 1f91263211a65afdabd19788adf7faf396befeed7b7803552f14907894b9e20f
// input: apps/web/app/(main)/compare/ihui-vs-windsurf/page.tsx 9e9daef236c0fca95fb9504884cb07cbe4c91e1c9f8227c3d8b7d7931e09cbd2
// input: apps/web/app/(main)/compare/ihui-vs-wordware/page.tsx db81303bed7f50efe9543d50af8571ab51d92ffe69c4ad29d3583045ee390525
// input: apps/web/app/(main)/compare/ihui-vs-zapier-ai/page.tsx f81cc55da1be78797c8c782131aeef76c7e86259c2b81e277fccc9e8ad9b8d0a
// input: apps/web/app/(main)/compare/ihui-vs-zhipu/page.tsx b36eb02646fe5b847afe4e9f0ac90de0ac3f6c45a6e8d7bd3663565bb0f7f746
// input: apps/web/app/(main)/compare/page.tsx bf200767262637948e88ec4a370e6b693b17ac949f5eb2de2fae484a9a1a3808
// input: apps/web/app/(main)/computer-use/page.tsx ea5e37b2b2213945be32967fc420a855a745e529a4cf0bb7eae9979fcf7f896f
// input: apps/web/app/(main)/connectors/page.tsx 7a00225dcc3816d56a5ccaefbcae787ddf9463bf52f7940add39f0f7b8da6cc5
// input: apps/web/app/(main)/contact/page.tsx a1244ad845dc6efc120ddf139abe78f25c3a8609f44c1f46852c9b4e773200ad
// input: apps/web/app/(main)/context/compression/page.tsx 12d6617fac9bc25097854a68c6721e4352488940c67237f6a95355a350f220da
// input: apps/web/app/(main)/context/mentions/page.tsx 8a7484a69a100ef6181e7f11659210607355f7105c27a01f0ecbaa68a091bf41
// input: apps/web/app/(main)/context/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/context/visualization/page.tsx 7704bf63407b785c867dbc5e43539fdeaf55e3e101a279d4e20d6a40693fddf7
// input: apps/web/app/(main)/dashboard/page.tsx 3058be4970cb296590e7810004be78f97618feb59d83fc268fe21d134c956b59
// input: apps/web/app/(main)/deep-research/page.tsx 061e6f0298e996822b40e4d0e908ce634b25dd710c7b7db7325d8e2bb739dfc6
// input: apps/web/app/(main)/design/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/developer/api-docs/page.tsx 80c840f2f3fadc84f015f543a2ce6a9d53081714282164855139bd7091e56817
// input: apps/web/app/(main)/developer/billing/page.tsx fb7b945b10d9bca65c158e91375e6061f82f2f9b9c6097be7efbd93d1f22a973
// input: apps/web/app/(main)/developer/capabilities/page.tsx 8f2d5bdc44630d9aa212c59f9674d090243e062dfd77144693c591fd73190221
// input: apps/web/app/(main)/developer/conversations/page.tsx 70c6916a1b1002b63801ff84d9a4331c3f46f62d0c6a3188e90f5c378fd0c218
// input: apps/web/app/(main)/developer/enterprise/page.tsx 2e065ed47905adc84b41e0507245151d4b91c4cd56093105b49f39e93d81afc1
// input: apps/web/app/(main)/developer/error-codes/page.tsx 7d4de61f2581cc4a0cb98c313a78a13b96cfdc405dfbb6e05f9ac7c08f2e372a
// input: apps/web/app/(main)/developer/ide/page.tsx 42c29f8d9fd8d46fec00270e1d6fbc4a7b7d6343c38b32df070b640bcb9fbe1a
// input: apps/web/app/(main)/developer/limits/page.tsx f08827a83a3e8291fea6f2b40ea70454c68b060f99203a31375fa2e6ee824f25
// input: apps/web/app/(main)/developer/logs/page.tsx 076499a9c960ac3891989cba05bf7fd6aa109e48425ffa3646e48c975a347c42
// input: apps/web/app/(main)/developer/notifications/page.tsx f3482ada12e85789edff59491e95ed76f1ad681f69cc10d01350fc306077e47f
// input: apps/web/app/(main)/developer/page.tsx 19c88e0ce3309058515b1e7efd32fe115826f2ad4b3c4824f5203a5494bf7df9
// input: apps/web/app/(main)/developer/relay/benefits/page.tsx a3b7c42968f2ebe785889fa88c4f1e28a03b2dfcfee41315739870a95ae47222
// input: apps/web/app/(main)/developer/relay/keys/page.tsx 758d4ebd855d028603dbcea8ac10060ecf6f9fac1b3ed4a69bba5d8c4f23c52e
// input: apps/web/app/(main)/developer/relay/page.tsx 7d3ea69e4e685a6462bbc97a24b7260defef769bae831ad39db226a874839b22
// input: apps/web/app/(main)/developer/relay/usage/page.tsx a3feba28b60c1e5f80ea4b6e58d752bb74a47eb06046967e10caee50d38b00dd
// input: apps/web/app/(main)/developer/sandbox/page.tsx 53be22262de534783083f37a1fc8750038f0711b50b1d7cf8d1b1076bcfec954
// input: apps/web/app/(main)/developer/settings/page.tsx 3fd604a67c8d6d0ba780b54941957d8a2d191c7c01071d238efd71118ced2d7a
// input: apps/web/app/(main)/developer/team/page.tsx 8e60a7899aa839d7c48ad5f11b7584991defc29b09a9b5c6ab7ef18b740cbeb8
// input: apps/web/app/(main)/developer/versions/page.tsx 503ba3b5c4990ba04ff9dba879fb935bb1f3191358a35f6204c9ccc7035f1429
// input: apps/web/app/(main)/developer/webhooks/page.tsx 50d462544136b87b7ecbb84b73b3da060fbbb80ee291ebf81952409c6db4789d
// input: apps/web/app/(main)/developers/page.tsx 910d713d01c9003a601923727cbb3524fe7f344276d7b4f61615d4f921873cca
// input: apps/web/app/(main)/distribution/commission/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/distribution/company/page.tsx a4ce39d4a0ab8d5b87df7e6fba662d34054e775e93a796b7a56bdc29c39b36fe
// input: apps/web/app/(main)/distribution/orders/page.tsx d560a1ef62fb049d72663705d8e4e793ec3d1c8d9275e6ac82d68a94a01d2ce2
// input: apps/web/app/(main)/distribution/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/distribution/referrer/page.tsx fc0e3c7e5c635ede6aad04cd11731949f84e1e617e0da8b5c8efe6badc19b181
// input: apps/web/app/(main)/distribution/team/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/distribution/team/page.tsx 7edf78dde914508ce3e9771921a92650e012c9c7bb9394a8eb09686f91c416d4
// input: apps/web/app/(main)/docs/[slug]/page.tsx d9e39fe33ef0fb967b1a6d248330be44f86ef1f4383ea8eeff3e6596d4f58284
// input: apps/web/app/(main)/docs/agent/page.tsx 2c708a2df82532ba66e448b711b3992c7757d1143af69a160e8c27d8fb740d60
// input: apps/web/app/(main)/docs/api/page.tsx 27786f0495bf16fa72330eea275ccea2d0035edebc0bbe58713bb8e4158a6416
// input: apps/web/app/(main)/docs/manual/account/page.tsx 93f96cc136663315dc0df2910c51fceb6c91865f6b9e68a6a51cfcc7370e6694
// input: apps/web/app/(main)/docs/manual/agent/page.tsx 0b6f8ac3f3d4bfdae3783f25ce09a8acedcfb6f03b75036bb329c6610479e5b2
// input: apps/web/app/(main)/docs/manual/ai-chat/page.tsx 43eb360bce1484c8430e9424992da93c589e3a07fdbad520497d42babcb6f618
// input: apps/web/app/(main)/docs/manual/billing/page.tsx 3f12d36b1c30843ff5b138eba6597c42cd4003c01d3dd5aefbd8ac654dbcc2d1
// input: apps/web/app/(main)/docs/manual/developer-access/page.tsx 9e6f51c3e2d43696a3f96c8656a0f21d40ad7fbbbad0d3774921d1a15b83ad43
// input: apps/web/app/(main)/docs/manual/faq/page.tsx 3311e0ec2dfc65236539fbc908e3165fac4ac6488f920b58144829d9c7b99980
// input: apps/web/app/(main)/docs/manual/getting-started/page.tsx b390ce13e4526b34fc53b3a0feded540377b5eaa9ee23630ce55f62c77627e6b
// input: apps/web/app/(main)/docs/manual/knowledge-base/page.tsx c1c486035bcf3cfbd69caee6194c1c1138161a39f6f2dd344474df33118c3411
// input: apps/web/app/(main)/docs/manual/page.tsx 235931ad145d9e06b0a18db373f107553e2732ef2069d7590ce47705f392dd2c
// input: apps/web/app/(main)/docs/mcp/page.tsx d582eb2bab5e388440cf0c5696a3e25bb52328f32520e10682635101e20e7ea2
// input: apps/web/app/(main)/docs/models/page.tsx 9df84acd13e26f476f2225518e311d72e057037a472468d94aa82bec700b43cf
// input: apps/web/app/(main)/docs/page.tsx f8bdf3fc6d0d92d227b3f5d75fea55331514f6ec4b6b686977d22236c35b8156
// input: apps/web/app/(main)/docs/quickstart/page.tsx 49acecff5c05cb44a758e6409dbb8bedb7610876128324a8c3c6782583a2dcbb
// input: apps/web/app/(main)/docs/rag/page.tsx 12640b0e9c627e90a32c616441b44bc704cdc89e9bcdcbd020f2d4932d76f271
// input: apps/web/app/(main)/docs/self-host/page.tsx d467db3bd27d8d503854be73edeec97e3e961bcf2ce05a8bab7babc729e8519a
// input: apps/web/app/(main)/docs/team/page.tsx 96e270c1164df6d5bd0aced3536f2051f3af9dcd33344baabbb1ce26ab098d52
// input: apps/web/app/(main)/docs/workflow/page.tsx 4b97eb6910cfa0f289fd0cef095f15bf999bc620161f7c64712df782a407a9f0
// input: apps/web/app/(main)/domains/admin/page.tsx 7b1bb44e3373c70a0af0ed6511b7a26006b7d1f1ccb48d91083de1b7143c9759
// input: apps/web/app/(main)/domains/ai/page.tsx 66e4f2226b262527e161f08d8ce3928a0ade3df116d57546342426bed1ed9842
// input: apps/web/app/(main)/domains/content/page.tsx efbd99c6dbfe8f278154cf6446fc3d3b4af0eb9c7b26696c9c11c6f4c4710764
// input: apps/web/app/(main)/domains/developer/page.tsx c54ac86de6f14e9de0fe87ae721bf66e8913e660b5a357d49c28e188a46b2cf8
// input: apps/web/app/(main)/domains/edu/page.tsx e4dc00e90db6bdf25e3e74da9faf47244436b02936e9499d8c63198f1e50c43f
// input: apps/web/app/(main)/domains/hr/page.tsx 618d852d8b5644646f613ad15672acf34712744216b1bf647997af39a3691def
// input: apps/web/app/(main)/domains/personal/page.tsx 329a5d2bbc5fa9b6ec73b84cb77f6c673bf0e5273e92264fbb2c8c4a1a0988fb
// input: apps/web/app/(main)/domains/trade/page.tsx 34a500c6e9adeb689a646f367955676970d6efc31d7b658ac1f6dbfb94e73239
// input: apps/web/app/(main)/download/[platform]/page.tsx b1d6b8f9c4978093cf439a739467168935c9687d253330cbb3909b023fdca19c
// input: apps/web/app/(main)/drama/page.tsx b8c49ce0435e93209159e4686d9530537ba383c86513e870b0370e8f8e2f1ec8
// input: apps/web/app/(main)/earnings/page.tsx d0a238192f3dcb6e362d17c419fa8b2b49b0ad5ee4f3a037882252687d88a4c9
// input: apps/web/app/(main)/edu-ai/aigc-tools/page.tsx 08960ef8cee6d7a38852d112e723ab11c2a0bf3a21191d9da9dd0d9db49ff664
// input: apps/web/app/(main)/edu-ai/certification/page.tsx 7b57a8a5e0ba9c5bdbda42f701abbe82b8e2557363f8b6741d00c8d17b43a07d
// input: apps/web/app/(main)/edu-ai/courses/page.tsx fbff55eb90593cfb752f52092654793fab92622ac9bfb8a34513ac45c67e232d
// input: apps/web/app/(main)/edu-ai/map/page.tsx 15480eae75ddb293a8370993b1f248c13b2294341441fe77918138a80e248408
// input: apps/web/app/(main)/edu-ai/marking/page.tsx 388a7821b7b76b67bc736fe4c4aecc239ec7a1f6299f2109386a6b85280cb1f9
// input: apps/web/app/(main)/edu-ai/outbound/page.tsx 205826ff80fe18081cd87af9371b7229649a088252178f9040e113809a5ca174
// input: apps/web/app/(main)/edu-ai/policy/page.tsx 60eb2a357dd3fd69a8f08188385d296e0f1a358db134ed093e9696067851003e
// input: apps/web/app/(main)/edu-ai/tbox/page.tsx 37a2cdac262eb55dbcffdb05a950422e3b402e32705429d7beaa37e5965dbac3
// input: apps/web/app/(main)/edu-ai/video-compose/page.tsx 429de43b005bc1c05c4e42d135a9a1c855758b3e5888b94369c00191c13ebde8
// input: apps/web/app/(main)/edu-ai/voice/page.tsx 91c5c037bc5e50920017ac5c6d78efbf5d2f5d6bfb1a9f9a3012c2bb86f1e64a
// input: apps/web/app/(main)/edu/attendance/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/courses/[id]/learn/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/edu/edu-management/attendance/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/enrollment/page.tsx 8567c9ef210e6dd75c4c723ab571d57e136b91fc505c15045e2661ef3b0c69c3
// input: apps/web/app/(main)/edu/edu-management/finance/page.tsx 500323a0cd189c77ebcfa57cdb7921828790ad273e25599be20526b06c2bf7bf
// input: apps/web/app/(main)/edu/edu-management/grades/page.tsx 61105889a152f9face06910aeb61dbbf8c75273b805d0be0d8b2284860509d7b
// input: apps/web/app/(main)/edu/edu-management/grades/trend/[studentId]/page.tsx c3ee9b429ddb39705c8758d8fa9055f544d881ffb04ceb18cb7e6ccc6389f227
// input: apps/web/app/(main)/edu/edu-management/history/page.tsx 0615ad92f5fa626e7adc275e8cf18e2df4e17609f5158fd1967a3b91a656b29b
// input: apps/web/app/(main)/edu/edu-management/homework/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/meal/page.tsx f83de6a725115b240f8507d8b3d378e8ddec3aaadcdfd3ff9fba02eea9d1660c
// input: apps/web/app/(main)/edu/edu-management/procurement/page.tsx 41e741db565702650780fbfbba34ee1b4e22e5fbe5cb12ad2971bb62137df4df
// input: apps/web/app/(main)/edu/edu-management/schedule/page.tsx 9c0b61ab6bccbd4502ab0f5d93d7273862b976015ae657274e923eb971a1b4b3
// input: apps/web/app/(main)/edu/edu-management/scheduling/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/study-plan/page.tsx a694a3bcf917afe21dab9bf015fcc45374464695a31d9812080d144a00503899
// input: apps/web/app/(main)/edu/parent/bind/page.tsx bf1a3c25add81881c5a2b8792e08b679509a7f569ae3995eb3dc1ddd6d0b322b
// input: apps/web/app/(main)/edu/parent/page.tsx 050eebc87d370ee3d123cb2fd70a89fe179872c82e8c19dc5f5991daf4ff8020
// input: apps/web/app/(main)/edu/progress/page.tsx d34acd6f19f3f58b0d3e49fcbdc4f978608a111dea802f121cf327a810380e83
// input: apps/web/app/(main)/edu/qa/page.tsx 20144b029b824fad8125b5ace6a660191b3a8fb2b0ea5ffe47dca1bea8fc4e2f
// input: apps/web/app/(main)/edu/schedule/page.tsx cd73bb1ead0d5ae6ddadecdb00995aae82384bd1a5a29daaefb17b96ac60778b
// input: apps/web/app/(main)/edu/shop/page.tsx 49fec77040d3024a7b6aa99ff0b017b7c1caa2b102ac5a4afd80943a465d9e15
// input: apps/web/app/(main)/en/use-cases/ai-design/page.tsx 479c219ac9a94a8f019faea5c33f60ffc965c31e140a50c41cfeb8a1e16b36c3
// input: apps/web/app/(main)/en/use-cases/ai-edu/page.tsx f79bb9aa50d4349caf303f9db522d2f8178ee08a723cbccdf33c7c9e32dfca08
// input: apps/web/app/(main)/en/use-cases/ai-marketing/page.tsx 3926176053beda3e88d658827f53be56834cc91d2d60fede26a840e4f5e78675
// input: apps/web/app/(main)/en/use-cases/ai-research/page.tsx 6edee2b606a5aa827641450947bff8add8ec6a600fc1637ad5a4e6285b0ec210
// input: apps/web/app/(main)/en/use-cases/ai-translation/page.tsx b0cd0bc42dd25f2f61405522ad1ba19c60362ecf67ae7ac30e3624e15e220c6c
// input: apps/web/app/(main)/enterprise/inquiry/page.tsx ef93e43aaa2f0690b23ff61610ffad21a45dd78e364fdc609f51c67c15f91dfd
// input: apps/web/app/(main)/enterprise/page.tsx 762e591ed44e934af31884795da51764bdc56f32ede16ecdeecda1d3a654bcaa
// input: apps/web/app/(main)/exam/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/exam/[id]/result/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/exam/page.tsx ffdc3bf7b069a171d8fbfaea4e9ec4c97eea1d949db52d742503aa40d73dca14
// input: apps/web/app/(main)/exam/wrong-questions/page.tsx 79f96b555781ad024b1fe0c5988678022de880c2062aafa59446844d630d9bba
// input: apps/web/app/(main)/faq/page.tsx 5fad33a4eafa13bd5caac018bc72a6de2646d0f3f38af25702c132b038f42d5e
// input: apps/web/app/(main)/favorites/page.tsx 15ffd1ef497f1969216f4717faaf1f8a601053e3c76ef6d58d6de3346f9e1d14
// input: apps/web/app/(main)/feature-center/agents/page.tsx 2bc49de15b41a0f4dbcf64aa0a7985df1fdd261b17481486a1053fa928c93fa0
// input: apps/web/app/(main)/feature-center/apis/page.tsx 24981d0c39572a31a930fea01a8efa5d256affc290e175c7e8de37b7bb83f207
// input: apps/web/app/(main)/feature-center/documents/page.tsx 55fd2616a9a4cf9b508604f62808c518478fd7f2342471b05d5e6b6fb0848e1f
// input: apps/web/app/(main)/feature-center/models/page.tsx 6420d408a7d08c9d3161aee8e620244920bcef6541bb87e1e66127988548e4eb
// input: apps/web/app/(main)/feature-center/page.tsx bd75c2fbfbf8550618be341c09c908ff02f22ac68102527fb912d60fff739337
// input: apps/web/app/(main)/feature-center/sdks/page.tsx 80a7e31acf24e438d7b2e647e9a0cec96e46cafc47b48e894e95d403cec87f43
// input: apps/web/app/(main)/feedback/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/feedback/page.tsx b01a470643c140dc3e92aaa5ddc182d9728ac80cd9f841c58c8ef63e3eda6083
// input: apps/web/app/(main)/figma-import/page.tsx c6acc99593987f512b8a53293a05d5f9ac68d6b3d9a3108b0d108da2ce651548
// input: apps/web/app/(main)/finance-accounting/page.tsx 2c81ab2ef21e4dc0c4b49b0cd665c1d843a58a1dcd59638cc4b2b4d4f90c1c22
// input: apps/web/app/(main)/finance-ai/page.tsx fcfa44a8463296996049a481cf448eb46dea92a0c44124e3729b89701175dbb0
// input: apps/web/app/(main)/following/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/forge/page.tsx 939d1449f90dac1c53e58a71c0cb6cabe72fb833ad085694dd8e76c3d2d7f658
// input: apps/web/app/(main)/free-ai/page.tsx de2907f2cfaad64da303f1ecca412a2f86dfd7a5674192004a0c26490cc13ffa
// input: apps/web/app/(main)/fund-data/page.tsx 818263273fdf4cee2a3f84b6c612f5f5f41f883719a796e019bf3cb756558369
// input: apps/web/app/(main)/groups/page.tsx cd1c9dafff08d1cd1954460fca81fb612ce84e6da88daaf6c02f37a10ea73340
// input: apps/web/app/(main)/help/[slug]/page.tsx d5edce4d9fea817d0ef01c52d6cabc276d819f463e3d377e7b52aa60f3301da8
// input: apps/web/app/(main)/help/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/hooks/page.tsx 7dec5e5a942f0f578e872e65a0221ad9c22343abc54e64744c2fcba47168961e
// input: apps/web/app/(main)/hospital/page.tsx b1070383ae7b1d0a64e9653f1445b714c0ed23e5d947ae877ade5a4b1c02d919
// input: apps/web/app/(main)/hr/my-attendance/page.tsx 3c0ca2578e1f01bf7347eca9da1867bfc24032d1e41ebec42e81d3a2a3c9223f
// input: apps/web/app/(main)/hr/my-expense/page.tsx c6f0b2acedc04a788d57fe4cc6332d22062c644a9637f83e36bc89f34723a508
// input: apps/web/app/(main)/hr/my-leave/page.tsx 1f9516f89bbb416710724749b4e98d3aa1b5c7b0a1569438f20fefb320bf167e
// input: apps/web/app/(main)/hr/my-payroll/page.tsx efbfde1e707a5eb1816a9a35e66045f68fd39de07250ada7ccc2f8a02220f78b
// input: apps/web/app/(main)/hr/my-perf/page.tsx 3dd8808bf44da00c7332a8a074fa455d2e2538278b95a2fc939b457622338fcb
// input: apps/web/app/(main)/hr/my-training/page.tsx 646af04fba6f231e6d6e2a9f6b9b393226b6d20bd210acbc30b8f24c781789c5
// input: apps/web/app/(main)/image-gen/favorites/page.tsx ab0b360aa491c0b4b37bd86c7ed3186e26b9bf94af493c099f689e1dcfbf3200
// input: apps/web/app/(main)/image-gen/gallery/page.tsx 064673d83d7b21d3c563378435e8bd2eaf2bbd5b80f9da48360f06d2f34cefd7
// input: apps/web/app/(main)/image-gen/history/page.tsx 1c891630d9994e019edd5b0d235ecc88bf24fc179ce538e21a9a5165aeb7d37b
// input: apps/web/app/(main)/image-gen/page.tsx 50871b96c27c2c0085eb8257a8e14d4100c64db04572d4b79a2087db8317e50b
// input: apps/web/app/(main)/image-gen/templates/page.tsx 60a106a9c8b8cea534901c46f0d970c7eb90416a70043ed5d05ef15ce6814dea
// input: apps/web/app/(main)/invitations/page.tsx 0953fc38c9932818304c2cc15d89c9d88735995a0a1bcc27b70a88e12c4ae4c6
// input: apps/web/app/(main)/ja/use-cases/ai-design/page.tsx 82d1a13b8e68ebaa48f04a4efd1108cdde7c90d3c89d778434859291302f838f
// input: apps/web/app/(main)/ja/use-cases/ai-edu/page.tsx 8dc6035fccc366de65cccbffa81ca96cacc8f8207e1d9db6c005951c0620d291
// input: apps/web/app/(main)/ja/use-cases/ai-marketing/page.tsx b073c6972fd6ddd890ac8e2a1ef356d0547e91b5827e728170707669a3f57595
// input: apps/web/app/(main)/ja/use-cases/ai-research/page.tsx 8e90da9a001e8c2f21c4a96337431e48e050704769bc3ff92fb9ecd8c6045203
// input: apps/web/app/(main)/ja/use-cases/ai-translation/page.tsx 58c8f56053ce74d2ed6aba255a6840c4890b17f21add0495b64dbfe21cdd356c
// input: apps/web/app/(main)/knowledge-base/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/knowledge-base/edit/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/knowledge-base/edit/page.tsx f88ede4d2a47b74b8dbbf5fd967db3608db93c46cbc62282030a4d0cba665ad4
// input: apps/web/app/(main)/knowledge-base/page.tsx 0f7449c2a6ae1147222048072888a0e1825c1e01a7dabea8948f877ae8dfa513
// input: apps/web/app/(main)/knowledge-base/search/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/knowledge-cards/page.tsx 7d1c7dd42f01345b3f8c70b9986f93d0df7d70dff3689cfd57464c12eb23357d
// input: apps/web/app/(main)/knowledge-graph/page.tsx abc1f703ba70094a688ef814c6019c737c308a3368607c3f79c4d76f165cfe57
// input: apps/web/app/(main)/knowledge-planet/page.tsx b08088255da8d59c8302d257d3368f14248c8557049d0fafd9b12bb2f2581539
// input: apps/web/app/(main)/knowledge-rag/[id]/chunks/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/knowledge-rag/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/knowledge-rag/manage/page.tsx 979e957948914dde66a553f87c77d84201fdaa304ad34213fac5c654cd751336
// input: apps/web/app/(main)/knowledge-rag/page.tsx da2f6c035da92b912a93f3ef7df3a999aa3f85da1d2ba09f4701b9e63a0ea934
// input: apps/web/app/(main)/ko/use-cases/ai-design/page.tsx 9caf638449e7de955e24c9e4d930e6c79c7b9ec9c6e72d088ee8e4b3e39de1ae
// input: apps/web/app/(main)/ko/use-cases/ai-edu/page.tsx 9a877fc334c035f86325a93b6734ea7971631f33582f21698b115f4757fd7b35
// input: apps/web/app/(main)/ko/use-cases/ai-marketing/page.tsx fe59f51a27c5bd96d75250f814285626646ba57f4ec267e8ef88ddad534e57f9
// input: apps/web/app/(main)/ko/use-cases/ai-research/page.tsx b185e2d650fa01745ce1660665c1c51e48b344f7a45b04146e989abdaf71c8ec
// input: apps/web/app/(main)/ko/use-cases/ai-translation/page.tsx 0f5745894a2d0bad2d21d813a999146f0c9791e36a0a63361e5198fc0e1401ca
// input: apps/web/app/(main)/learn/[id]/homework/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/learn/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/learn/[id]/rate/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/learn/buyconfirm/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/learn/page.tsx 9b3674f7e254a16273851f363a6011ef7c0c35fb8290ed9f667519ef88eceb31
// input: apps/web/app/(main)/learn/payment/confirm/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/learn/review/page.tsx 2228ae2175d571a275eabc96354a261e71ef48a435b800fb9a8a2de86493c753
// input: apps/web/app/(main)/learn/topic/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/learn/topic/page.tsx 6d4addbf1678a281360ad7812dbfbe5e7e2601418883b66b859482d94b3b5c25
// input: apps/web/app/(main)/lecturers/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/lecturers/page.tsx b55e310cb75668593136fe2776f498e8455700227210d9a3fce3122e790fac2f
// input: apps/web/app/(main)/legal/service-specific-terms/page.tsx 32c70ee8c0eb93916118c1cb67050a766c32f0ae86b703afb2ebaf2a5c51e187
// input: apps/web/app/(main)/legal/supported-regions/page.tsx 69e4af9dda1fb56fa42e007caac458a15fd3d5390560f332b12377cb4769303d
// input: apps/web/app/(main)/legal/terms/page.tsx b4536b1cdb949410cdbb8601c615bb979693f50b7c6eb60b275001dadc35cc3a
// input: apps/web/app/(main)/legal/usage-policy/page.tsx 5ee054547344e87d802681d3e6703ae483712e0bc179e734d7383e66aa13f6b4
// input: apps/web/app/(main)/letters/page.tsx cfa4f0e3b12d6f1364980117c3ae526135ac0569d0ff8cd880d3f1b54caa000a
// input: apps/web/app/(main)/live/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/live/[id]/play/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/live/host/page.tsx deae7a4f399f722f5a2c1e0ae18dc937cd25e50c5c0b6fc1248b2c8a35e1bff9
// input: apps/web/app/(main)/live/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/master/approvals/page.tsx 2d89a8fd2a3dcdb708b6f1e99e132b7d6071ffa3da30f64ccc2ec7925046163a
// input: apps/web/app/(main)/master/page.tsx 299ae5cd351f4ced58acbbc1d3e8c8ff562180b0b8256e0419885d07ad327513
// input: apps/web/app/(main)/mcp-projects/page.tsx 4452f14ab9b442f2061f63d19e3a44ae3753fd48d97464a27268c125ad914130
// input: apps/web/app/(main)/mcp-store/page.tsx a9ef11efcf47ec94485b2a63819f8926d97504565de51988b43faba068b3652e
// input: apps/web/app/(main)/media-tasks/page.tsx f904858282a8bb1edcab64f40376e6ff62946dfd3971a726af5601fe94d727ae
// input: apps/web/app/(main)/member/addresses/page.tsx fda655824d99bb65220a446cc2ecae2228290f617007b031d6c8d0df13a44541
// input: apps/web/app/(main)/member/coupons/page.tsx f7604cc116c6caecd79309432569784f18f7ff3f0d2c2d4e1d59edd8f1d9df7f
// input: apps/web/app/(main)/member/dashboard/page.tsx 8b23e04e879d00b25b4db5e8204d057a5b08ada0ba497ad5eedbd20296a4a0ed
// input: apps/web/app/(main)/member/exam/record/page.tsx 4716a41652f850b8e2869ae6a8a1e6ef52aec12fdb4f8dd238915605766874e7
// input: apps/web/app/(main)/member/exam/sign-up/page.tsx 66e5b0de61136fd433bee382cb7e1bb78c7e58becf138ca5275732567e615701
// input: apps/web/app/(main)/member/history/page.tsx 57da73ba8bc7c18b45c725e15b1cd7283125f8c0af580706a97a795854f5ade5
// input: apps/web/app/(main)/members/page.tsx b7dd43ecbce9f752cf1227a753a6763dbc61827cb3b02129fb371557478b2c8a
// input: apps/web/app/(main)/memory/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/memory/new/page.tsx 6dad5093855c728f8bf8504d2fb6f95df2826beeaa9bc543446c1f54a2485949
// input: apps/web/app/(main)/memory/page.tsx f6f48d191fac525bfe620b541d0694ca26fd0bf857fc351fc793c1fd357641ff
// input: apps/web/app/(main)/memory/scope/[scope]/page.tsx 45f24d792297b6925101e7a984e03b50505013ccb6531401ff801a5c4d6783f1
// input: apps/web/app/(main)/mobile-dashboard/page.tsx f842ccb24512e07fcec014c94c08af18d0eeb34b699579956b0202688479c55d
// input: apps/web/app/(main)/models-pricing/page.tsx 7bfedb93e3f97f73026fb23da0e4eac53fed9c6d1065c1bf2c70c5adcd7101d4
// input: apps/web/app/(main)/models/channels/page.tsx 11ba9242bbc3d6f729a9d740170b5322e77c7f9ccc9029327ad1e288fe3939e5
// input: apps/web/app/(main)/models/contact/page.tsx a9de0ff3d0758f63abbaafdb2dc69b8dc8215567c375b35ed4f0447e22933e60
// input: apps/web/app/(main)/models/eval/page.tsx 40f6c44c9cf2ebff785ecedf4185a103dbaf6fbafd99e8db6a99b150875244b3
// input: apps/web/app/(main)/models/openclaw/page.tsx 407e8022ea8451aa5b655571bc103b72c2d54ab1eb238e4be9e1cad20e24ce96
// input: apps/web/app/(main)/models/page.tsx 10de500379fd5a5f274e3df5adc9fc65afe14f596be21e715444cd0793e2aa7e
// input: apps/web/app/(main)/models/prompts/page.tsx ed440e62dea9df118b10d9dd033d09b041f4128212f6421077cde6e264e504d3
// input: apps/web/app/(main)/models/trajectory/page.tsx c278e3e80d59d3a8a099192a756c358c5dea5d89c55697c227cf8a304a765e64
// input: apps/web/app/(main)/models/usage/page.tsx aa7d9f2151c4cf1eeb1f5f6f6742f95c93987ddc79aa4c2baea3de10f9b9ffbb
// input: apps/web/app/(main)/news/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/ai-news/page.tsx c3ee7723fba30d50b065a71f95daf3623cd9458c6dcab764e908f3acec71efc1
// input: apps/web/app/(main)/news/ai-world/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/ai-world/create/page.tsx 3fceb25854b410753b70aa2cbb0bf6ceee97f7d176e7a26a9aad3329b560e6c0
// input: apps/web/app/(main)/news/ai-world/edit/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/ai-world/favorites/page.tsx df9c99f4f74cd0e9f6e2a1cb170f17baf96f62da28c879f84bc92ff576eacddf
// input: apps/web/app/(main)/news/ai-world/page.tsx 5306c073a75b1bd80733136ec6f3eebfd077aa8597582f2b39ef96237637d17a
// input: apps/web/app/(main)/news/ai-world/share/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/announcements/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/announcements/page.tsx e0a498e9dfa5519141c5b03e2742da45b285567ca79b7e8b9635de790b34754f
// input: apps/web/app/(main)/news/articles/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/articles/edit/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/news/articles/hot/page.tsx 0dddef8288952ba8785c72782c8d7949318b4776fb90cfc6596961a02ffb8121
// input: apps/web/app/(main)/news/articles/page.tsx 1890245a22ae5e966224d6d2d88cba56a06d22da251d3399fc85629bf15c0e0e
// input: apps/web/app/(main)/news/blog/[slug]/page.tsx 007b5b726409b647f54565336c04a83314dfa875417ba3e6af5db27622ce60d7
// input: apps/web/app/(main)/news/blog/page.tsx f098ce54f77496364487e856e243acaa37da2537a31227b59b7845cfe9761b7e
// input: apps/web/app/(main)/news/category/[id]/page.tsx cacc1e84a75e917e8c352f5f023d79d2b2f059f6faa7fc4544eaff2d947151e2
// input: apps/web/app/(main)/news/page.tsx 31637991a1ea12bf8a58294df7d5b8146934a9e683fdd0f2966767f7b08b9d6c
// input: apps/web/app/(main)/newsletter/page.tsx cdba2b84b0d8d5fb0819ab75d90ff7f6483e66c9e333899f77dea5a129224d67
// input: apps/web/app/(main)/notifications/page.tsx f8a3d4c00657c755f46047cc3aebd453503adfeeb4f4e9c10dbacfae01ffeb6e
// input: apps/web/app/(main)/oauth/authorize/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/oauth/my-authorized/page.tsx 72bd93e7820153921a29b016fadaf89e4af782de0adbdf4e5bf349bcd21b7f81
// input: apps/web/app/(main)/oauth/platform/page.tsx 77ac7b896b820fe09ce4e79ebda378d1058e4f03ac900671d70baa501769c4f6
// input: apps/web/app/(main)/onboarding/page.tsx e08b37819397cbcfc2e8513ddacca3ed72886ea9124bae18adb42d1f4a8ae932
// input: apps/web/app/(main)/openclaw/page.tsx 2c7b20e43f64209e364976a0a3428e5f9a620d444c1fc2c56022c416fcb2b701
// input: apps/web/app/(main)/orchestration/page.tsx 4278c9f1c2bae1543879c550583cee1140796c19805a1e73ea24ee93d58a0cd7
// input: apps/web/app/(main)/orders/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/orders/page.tsx 0dd850fcfdbbfa29509ffa4c9fe6413ec706d29be748806ee25dea1ae450c048
// input: apps/web/app/(main)/p/[artifactId]/page.tsx 021b94ee2d5632e61ce741feca948adad2f18ddad92122486943e1200b128471
// input: apps/web/app/(main)/personas/page.tsx 7e52b917696e41aff9a1cd9b055ca40a0b45074acf7dc5aaac1483699b61d01f
// input: apps/web/app/(main)/plan/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/plan/new/page.tsx 92d2682b4633ed92222e769af44df75a271aba4254d67a0b6abc1bb5e85b5bd2
// input: apps/web/app/(main)/plan/page.tsx e7e5a55e2004d24e346547aca2c6cb643b4a9cf4a3395d8a36e67d5e49211f4a
// input: apps/web/app/(main)/playground/page.tsx 8d6d70f445a38e2e17b780a63a6cc354a3aed719a3222ee744a6c1c92f40dc4d
// input: apps/web/app/(main)/plugins/page.tsx 70db38777460fd38bb09b81fb8c84060a6ff146c050cc4c30ab05c7048f2f264
// input: apps/web/app/(main)/pricing/page.tsx 5e5dea890556bdabeda37bcb60beac95f87c99dd370b9e4cadf1be636f7d6755
// input: apps/web/app/(main)/products/page.tsx c2d683f44fe1bdd7ee3fefc13ffb2fc845fa65d3a6df6c647c478fd6dfbf522e
// input: apps/web/app/(main)/publish/account-pool/page.tsx 4a7592d0e43f285150c3f29f8f1c9d1fcccf5ba2493d2f18de4285862f50fb89
// input: apps/web/app/(main)/publish/accounts/page.tsx c7f761494f73e4e82f91c7d37fec97673fc3b7741c9c81f64f5539e34341f14a
// input: apps/web/app/(main)/publish/ai-draft/page.tsx cd5309c4e82305ccb5d93f53ce9fc827cc71cbbe57b8efda79349c9ed95d5976
// input: apps/web/app/(main)/publish/analytics/page.tsx e78d885d16afc029c03d7c5e81dcbacef33616707643f8bee542cda46afe12cc
// input: apps/web/app/(main)/publish/calendar/page.tsx 5cfc9b1d709e36035b6b4a6e251e9a2da34ea71f370e69cd1020c9ea545e889d
// input: apps/web/app/(main)/publish/history/page.tsx f083b66faac59513739661606d2350dd1df7bd8025df507d8356ad1fd4e91b50
// input: apps/web/app/(main)/publish/monitor/page.tsx f2a6060f680a0666da405af81adca5bd09dd2b67c6e67939540cbad9dd96baeb
// input: apps/web/app/(main)/publish/new/page.tsx f9590ddb43a7f2d31c0cbb97b877b443494ab850f7bba1dce750a6bc729d88d6
// input: apps/web/app/(main)/publish/workspace/page.tsx e5bbac4358631ecdd6112abb0623db0f75d753b11fb900b3c0bdfd91cd679021
// input: apps/web/app/(main)/purchase/page.tsx 9b9037ab03cbfdad16c70fbc52f51f7030a69d6b495c8eeb7b35eb5fe0765d5d
// input: apps/web/app/(main)/ranking/page.tsx 0f6218843d9700d5273604c9e4f818231c2ff3e0c74e07483fbea46850368f3c
// input: apps/web/app/(main)/rea-capabilities/page.tsx 8bc705c4681c65f5d11dcb2af615f13ea99d2787a82241cf8e75aa5c58456d17
// input: apps/web/app/(main)/recruitment/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/recruitment/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/refund/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/refund/page.tsx efba5fbbd66debf72775cd04a880f7f3138009ed782cb6444f50354ccdabc1b4
// input: apps/web/app/(main)/registry/page.tsx e8049c8dcd7cd5136268f7b267ed8d416964f7a6d0200486451a5b85d2ba250d
// input: apps/web/app/(main)/remote-terminal/page.tsx ee8094697ac3ce3cad15d3eb5341396b30ad5ac71bd7b1018d016894307666c3
// input: apps/web/app/(main)/remote/page.tsx 1be9abffccd4e76c53ded578e8c49a43b7ae552767158a6a44548c348cd3c964
// input: apps/web/app/(main)/repo-wiki/page.tsx af8562b5bb8630b571feac88b45e73700454fb33d841cad498b66974fe01b0a1
// input: apps/web/app/(main)/resources/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/resources/affiliates/page.tsx 328a1d143d0a5cfb197748ca15940ceac786a31ad6d511f0bac8caf1ba7cfd3e
// input: apps/web/app/(main)/resources/edit/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/resources/page.tsx 5817fb0caff123ccdbb576fbfea28d3f48909f963ef33e20d75230be4083550d
// input: apps/web/app/(main)/rules/page.tsx e8e317da7b0d071e47801e93643768ce86ada82117db965915294c3ce60bee41
// input: apps/web/app/(main)/s/[code]/[[...pagePath]]/page.tsx f2faa58dee17e642711bc6a249c8d6e7e8f6b5bd497ed8798a2b6cf71e39c0e7
// input: apps/web/app/(main)/sag2/page.tsx 47443f3ded2516cda882b645c5a21d657279a29f029ee8a4fa283ce6ebd21628
// input: apps/web/app/(main)/schedule/page.tsx 879105acc922beb301ed8262d68ddd7fd9054265c145cb07e81ebc113843e4fa
// input: apps/web/app/(main)/search/history/page.tsx 866a6231d710b0dfc68a2a8c07959895d36a8fdfca816d7387bf23a6a2dc4696
// input: apps/web/app/(main)/search/page.tsx f3abedeff04c87cf0fe0dc81ba6884bce06dc38c4566141b907de8b0b90628c6
// input: apps/web/app/(main)/self-media/koubo/page.tsx 4025c4bc0f3149a7e7a1907a6e371509ee356d6a2a708fb38904b9b5fc480a23
// input: apps/web/app/(main)/self-media/wechat/page.tsx 4fc4c9ea5c487dd4681fe488c9b8d2873488dad5631effa37a831c90a1e0ee1b
// input: apps/web/app/(main)/services/page.tsx b54ca5c46d6700ea0fd78c5cac5efde5d04098a2be51feba7d745667d6dc7c8b
// input: apps/web/app/(main)/settings/account-deletion/page.tsx 881971bafb1465a7cc8725764f39023f301911b9d1e2366a41b9ab6eb691b951
// input: apps/web/app/(main)/settings/agent-security/page.tsx c91b4c562a7cfd13f9f5036a8acfda971fb6dedcc574b5c675cf43e19e4e2598
// input: apps/web/app/(main)/settings/api-keys/page.tsx a7dbc19c182b692c6afb78b272e168cb450c2233399d9683c5ad41765202f727
// input: apps/web/app/(main)/settings/authorizations/page.tsx 4bd41876c731d5a92696048ac709adc0efb4845f7cd9025d87cef7608750778c
// input: apps/web/app/(main)/settings/billing/page.tsx d3b473d544f3c65740831f653eccfc66dc811438ad1138d0667e7404f3f011bc
// input: apps/web/app/(main)/settings/connected-accounts/page.tsx 39b41e6180d9ec3fa4e8b681df8e16018f9b97ab8e0aea4d2851ca2d3a40980a
// input: apps/web/app/(main)/settings/data-export/page.tsx 289d7df4a569302da6e6d32a1fc631556545ddba12f3a3a31bb49b6e5d7b5ac5
// input: apps/web/app/(main)/settings/data-rights/page.tsx d98118d9aa0ecc779dae9d7ac2c7cea5a18155dee5a4efd2241e22da2b9527b1
// input: apps/web/app/(main)/settings/devices/page.tsx 1206a7074194088df1d3cc36e4c87d357efd74670b2a5add878cda1c7fee7893
// input: apps/web/app/(main)/settings/gateway/page.tsx 9a4af6b9d0326cb5f4932d490e29c44bfe79fe6a8ba8c148c3e972e74a8c9807
// input: apps/web/app/(main)/settings/icp-record/page.tsx 6524629dc5a9d07d534922c7c447a7ad8e5f18f3fcb2540fe5a81bc69c287d4e
// input: apps/web/app/(main)/settings/import/page.tsx 7ab15c2ae9889efd7a244a8c64937445d76326fecfa0a730c4c158d79b5c4250
// input: apps/web/app/(main)/settings/llm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/settings/login-security/page.tsx 7c13b93c25ffbe712cf6096cb26894606d2e662f12dd17eaebcc9c292ffa7265
// input: apps/web/app/(main)/settings/model-record/page.tsx 488b25e709273e8adaafb8b163a3871bfd8748ebf343a2b2b30c89a8a5d7156e
// input: apps/web/app/(main)/settings/notifications/page.tsx a2e6c91c6f0c2bac86923d9c3cbd5eb00b4b631c667a873e9bf77a3d48ece8b2
// input: apps/web/app/(main)/settings/page.tsx bc8ccd0961c3c68e34a67fd43b56f95fce9b8777800a218b9ed5df0b49fa0e8c
// input: apps/web/app/(main)/settings/preferences/page.tsx 608a8c803ac750a548d8e64332ab900f59e6ad30c54a3ba94fa543918c0a0865
// input: apps/web/app/(main)/settings/privacy/page.tsx c0cdd548fe183cb7cdd242ce147de153d632ce6f1ef748f1d49f28ada8860fda
// input: apps/web/app/(main)/settings/security-log/page.tsx baf124248d4cfe651196c9e9e1b2f7c7ae4ea4d6a381a9e3c88603b8319a8601
// input: apps/web/app/(main)/settings/tenant-apps/page.tsx 805d7fa445e38b1d33e20a74977a04375a44e7b12580700d6bf8dfae742ece81
// input: apps/web/app/(main)/skills/market/earnings/page.tsx e371d1c437a6c751148d8b340b3f948089f14f40dc9be59fd6de5ded832b6359
// input: apps/web/app/(main)/skills/market/page.tsx dc964f6dfeb6697d9a4a060db6af5c1b02a5ba9a6d42449441dbae6ff47c9aa1
// input: apps/web/app/(main)/skills/market/purchases/page.tsx 29e224767fae1a4862014006ac44fc29d18f4ab3f71924a90691e2a80607817d
// input: apps/web/app/(main)/spec/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/spec/generate/page.tsx 5822e6a80ec88251d71a200b2221a659be64cd51caff8243e7b9d218c39d6898
// input: apps/web/app/(main)/spec/page.tsx ae668c13c44d063a808e09ed0ece35eb7d8ed1e369224e7e15129863c76ff66b
// input: apps/web/app/(main)/spec/templates/page.tsx d3e75062c9f1874bf21a511eef1119a52439a710d6e2b65a588763c4d513c275
// input: apps/web/app/(main)/sponsor/page.tsx 68880f94f6ba6021dd6f4353d3fd40a8b20ed6a6fa2dd24738f63b42aa01a3cd
// input: apps/web/app/(main)/stock/page.tsx f5dd9f6833fc80d92c1f65df2bf776baddd6e8f30974be8773c549c13e18a5c3
// input: apps/web/app/(main)/student/certificates/page.tsx 4da51edff23f399f4ca3daf054984bb9b4927cd2f089ebb44f04493bf3ce90a5
// input: apps/web/app/(main)/student/my-articles/page.tsx 4cd205ccfbbc315d62b9f592c6b7d1c1b0c38debbb29146f3c86b39537817dc3
// input: apps/web/app/(main)/student/my-asks/page.tsx 8526bf2ca2e17d88af96d999c845bb32cb0048f819f74da436583fef55462199
// input: apps/web/app/(main)/student/my-circles/page.tsx 2232dda04ea472454e375459516ced25588e409143edde375a2859af78b2890b
// input: apps/web/app/(main)/student/my-lessons/page.tsx 0f2f316b0d592760ded93c7f3d089972bb360b3b7754857d6c6ad950e8f180ff
// input: apps/web/app/(main)/student/my-resources/page.tsx 4402478b87dcda8e3e56c2fbc7b1420e667760d36493382eb5dc9125aa1ad3a3
// input: apps/web/app/(main)/student/notes/page.tsx 0bc4b092cbc296c52f274fac43d4c1c5c06129bd2d8d1f52d2f01473540f441f
// input: apps/web/app/(main)/student/offline-records/page.tsx 8b9cb241bb73bf7e874079bdd99e67c1f8f034d8939fdfba644285914c301ef0
// input: apps/web/app/(main)/student/page.tsx ddf93861c5043eb442931cf658862bc7e71bae1cfa006e7eb6e17dcf731bdb6d
// input: apps/web/app/(main)/student/papers/page.tsx 9e207597f23cb69db25605f2c30e1256416cf4a8bc42a66cf1fe94d256ae1263
// input: apps/web/app/(main)/subagents/detail/page.tsx 984254f7629aa023a7c03c41296bd1170dd8a986e7d14635b8beb70d4b844a35
// input: apps/web/app/(main)/subagents/dispatch/page.tsx 8e0cd2dd5e963df7adad717b90fd3a391673ccba5d469dece8b2f51dcfe7ae70
// input: apps/web/app/(main)/subagents/page.tsx 9315b6c2551b22fb91ace7a4c050508bd4b11dc4ee40e2fa73ceccb376911e4e
// input: apps/web/app/(main)/subagents/topology/page.tsx a8ad0c9d05cd458769053aee3a262e71b552362ef168940767c5fae1a7dd63b8
// input: apps/web/app/(main)/subscriptions/page.tsx dfa3ffa151c6ef795c00025961dcca0eff86626e571f0161fe85498bc3f12d38
// input: apps/web/app/(main)/super-agent/page.tsx 6840cfaf9d28659d0f4ec1a3698711b41bd00f4ad5dc438f5761bf0c03769b09
// input: apps/web/app/(main)/support/page.tsx 41bdec039e468b9c6e018f641791d62f182432db3eb3a49bdc9e035d1c04756d
// input: apps/web/app/(main)/tags/[slug]/page.tsx d5edce4d9fea817d0ef01c52d6cabc276d819f463e3d377e7b52aa60f3301da8
// input: apps/web/app/(main)/tags/page.tsx 1d150f9dca48e30f4fb4a0a73090b701c6f6567697451b57ae9c0ff65b2e226b
// input: apps/web/app/(main)/team-knowledge/page.tsx a21e10fcdf5e2dc1dcf9459a67c3557d904911cab9f405465e91ae967e922eb1
// input: apps/web/app/(main)/team-memory/page.tsx b529a3b77728483b907a156b5bb4d830df121aaa16ca9a6b8dd9a433498a7c2f
// input: apps/web/app/(main)/teams/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/teams/page.tsx 15a211fa077a2b74d38c722e6d602a7f106bd5a676f17318a94d465e5fdd342c
// input: apps/web/app/(main)/tools/exchange-rates/page.tsx 8f005db110cd43e892241bbba57c0e7f62db59f082b75c59b59dfcae096cfdf3
// input: apps/web/app/(main)/tools/page.tsx 5ecca14027a0bb6fe56276f47fde9a6dd06fc80e628c523ae6335b2ce9a49791
// input: apps/web/app/(main)/tools/pdf/merge/page.tsx 53f3aea1eeddbd25d01c039f2d154f2dc33391b8ed7833e86eada6511c66c1ad
// input: apps/web/app/(main)/tools/pdf/page.tsx e82f5e57e3c59cf5f667dadd75eb4d7776b961632db48a4e4468a917418e728e
// input: apps/web/app/(main)/tools/pdf/split/page.tsx 1b2dfafc19420a596a4a7469ab37e8c3bf856af4cfd47bd239d8bd4b59023b8e
// input: apps/web/app/(main)/tools/pdf/watermark/page.tsx 6b4ac3bc37753606bc47e7aa74e2f51305b65f0391fe22580903cd8eacf47329
// input: apps/web/app/(main)/tools/voice-stt/page.tsx 6c2991c65275a9698fdaa99655bad4d46cd867b1ac3f4c5d94fd3d081dee672d
// input: apps/web/app/(main)/traders/page.tsx 07209531a1fe72577049ee57625fea6f6db149ab59ba58e34bf81053f95ace79
// input: apps/web/app/(main)/use-cases/ai-design/page.tsx 500f7f6b7fbc5ab0ece4fbf12486fcb7dbc5003a51517058c77e6bd57de3a25b
// input: apps/web/app/(main)/use-cases/ai-edu/page.tsx 4511e9a106bea3d2343e95f18924812a4bb2f84c08ee2255f62a6379353560f1
// input: apps/web/app/(main)/use-cases/ai-marketing/page.tsx d7da621aec1643214872bcc039590fc3601e278c7780b4f8c26c486c0931b608
// input: apps/web/app/(main)/use-cases/ai-research/page.tsx ca00c2f33fe448977637db7a0abea1147660cd00b7bc8268be2f9ca8e75dbb67
// input: apps/web/app/(main)/use-cases/ai-translation/page.tsx c35ddfc297153a11848c5b09a1778d7370dd42ad0a09d40c9cad78f14ead1b09
// input: apps/web/app/(main)/use-cases/code-assistant/page.tsx f0a80930ac025a7bc53e644074cf13cb6db24f74939e984a9b2cc8df11736f0b
// input: apps/web/app/(main)/use-cases/content-generation/page.tsx 36599c05ba2b18a2eaf38d4575a8cfc5c26923c79304d943f2ef7c9f18df480a
// input: apps/web/app/(main)/use-cases/customer-support/page.tsx ff63a3ed29b85d95bb5d3a68097b83b24a839e44e59746c6de2f7a2be0e9a2af
// input: apps/web/app/(main)/use-cases/data-analysis/page.tsx 391885ec14c6a770969164d4d68e33a151400224a63dad22933b390918afc287
// input: apps/web/app/(main)/use-cases/hr-recruiting/page.tsx fd29013171c107d3c44c83ef963a7c732989be6f474eb6ffb6c26e52ac657f43
// input: apps/web/app/(main)/use-cases/it-ops/page.tsx 9e16aae2c0516c28a11fed061e5468ceb38c948cb49e0f9d1c458600b1e09f96
// input: apps/web/app/(main)/use-cases/knowledge-base/page.tsx d4528badaabd11a5a7e4b33d3a804f1dd7744e7ba13a1d951cf4c6c85352feea
// input: apps/web/app/(main)/use-cases/market-analysis/page.tsx 36f37ea5ecdf2f60e6affe8ca48bd310e6350c0576a12a3125b28766dc2b0c6e
// input: apps/web/app/(main)/use-cases/page.tsx 46be516f096166ae1e5548728cf4fcf7acb694d24e2c9780793aa949e9c6a33c
// input: apps/web/app/(main)/use-cases/product-analysis/page.tsx a387e2291926ac51e5ee82bf19b48873737fadbe2188948c15e058c6bd669265
// input: apps/web/app/(main)/use-cases/sales/page.tsx 923fb7ce689cb3f1de31f9da077d1ad75f3572d11713d2232a837f1f5ca52b60
// input: apps/web/app/(main)/user/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/user/profile/page.tsx c97f5335cba6921cd5f1aeed439a26958888204aea1df2b2ca5d3ed38338e8f2
// input: apps/web/app/(main)/user/qr-code/page.tsx 0449910812e78aad9b6555f8ff2a8adccde7788535406624ca0b1b5d752dfdb6
// input: apps/web/app/(main)/user/realname/page.tsx ad56d5086fb8f60cf90a81375acad889d9bff53c907dc57156465c640c353fec
// input: apps/web/app/(main)/user/sign-up/page.tsx 11b6b680c205a131b4f813e4bfa5bd51c568a05692f1bf89913232656f6f0ec7
// input: apps/web/app/(main)/vip/details/page.tsx d4a663c1f7dff816a226cba08b4ed2c393d72f536433c3f3947f7ab71de61e9e
// input: apps/web/app/(main)/vip/enterprise/page.tsx d4677c6733719686c1573f5678c72dd6906ddfebab9239016cf8f8003151733b
// input: apps/web/app/(main)/vip/license/page.tsx 1833886c3723f477b6dadd5216a51aec67525b8812d20a2f41266bea53007e0d
// input: apps/web/app/(main)/vip/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/vip/referral/page.tsx 71084773c75fc40573b089965a9f41f55cd4de9b70509527aaf2c2e754f9ebea
// input: apps/web/app/(main)/vip/refund/page.tsx 370a35008f2e7725fc536d4e88c3846e998d2fde4545b2e7b853037fbf63fe10
// input: apps/web/app/(main)/voices/page.tsx b9eba5b74277ca500531ac419cd7a8dc8e487fe07744493124debd42fd0f4dc7
// input: apps/web/app/(main)/web-tools/page.tsx b404379915537504eefa523e812d94487cc5e3c56e4dfc8d8be2696ac10e7581
// input: apps/web/app/(main)/workflows/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/workflows/instances/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/workflows/page.tsx e0a788476265d64b8308ec9e2dbe7f7779355949c4db57cbcd9cc3ff76d21ead
// input: apps/web/app/(main)/workspace/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/workspace/page.tsx 36c64ed75b0fb52b0a869ca98cf809206bf219404cfaad48d999f397af8057d5
// input: apps/web/app/(main)/workspace/permissions/page.tsx 7d8e845ccbf94d2df009feb85a8c8a7eac3faf7fc422e00742cc0c929385ff17
// input: apps/web/app/(main)/zh-TW/use-cases/ai-design/page.tsx 460fb547daf15e5aaef1ab6dba006ca0739f34070a55463bf8ba3e7e78f0c4d4
// input: apps/web/app/(main)/zh-TW/use-cases/ai-edu/page.tsx 1a771a21c8313e35122774527d51ee0234db7d82e211bb65b7b5530b7e9bdd68
// input: apps/web/app/(main)/zh-TW/use-cases/ai-marketing/page.tsx 4a6f03c184df352ca1a9f00f0d80062e658506ef25a1826a78397d0e6c7b80a8
// input: apps/web/app/(main)/zh-TW/use-cases/ai-research/page.tsx 8ee2a70cfea2fec75cb82690aa8256c1a07f6474d5732180e81f125a3009024c
// input: apps/web/app/(main)/zh-TW/use-cases/ai-translation/page.tsx bf83db981a6cc5bd0e3ebb5684111c70ef30a2cd14d073ce1cba4e676ddfe1ee
// input: apps/web/app/(marketing)/page.tsx 958a0e9f69660ffa037ed731081bde4f5a979beaa88aae49f3d65c458636fbbb
// input: apps/web/app/browser-pip/page.tsx a698e3124224fcc0ef69cadd6004e91a50090b2ba44a55ed2db654a74810526a
// input: apps/web/app/en/agents/page.tsx 6d46824aa3ca76723d4102813d49f7ad3e23658ae8869a3adf710c02a5d0e64a
// input: apps/web/app/en/docs/page.tsx 954246816619ce508f01b5437eb42571cd2b5bdab655630753fb57937af36fe8
// input: apps/web/app/en/models/page.tsx 4a806616c4fdb5dce45dcb83a7f2cc77e5df135ab188dee682a176faeaa5152a
// input: apps/web/app/en/page.tsx ad5208e1ce9e3335236bd90eeaf2076350c4722905fb2ccc1aa17a3cc863c3b2
// input: apps/web/app/en/pricing/page.tsx d1808d5ac1557ed5669bc61feeb1ba471bcc7b1a911b25e916c72fbed0042fe9
// input: apps/web/app/forbidden/page.tsx 7e66da391b84e4d0d9f04663f7080dd7ac926b44bd5823780a5e3bd88d9d990f
// input: apps/web/app/gen-ui-audit-verify/page.tsx 23578c6aae8c3e37d2d647684a37dffa129e7275846fd5424ea050ff8e43e8b2
// input: apps/web/app/h5/share/[code]/page.tsx b48a6076a83aa342979dc8836ec0553d390d0c2cb5bf214dc6df3314680a4adb
// input: apps/web/app/login/page.tsx e193029c7b1c3b3d45650cc92e1b6ea5a49b1109b01494db74a4a5a6849b3355
// input: apps/web/app/m/master/page.tsx 6a011f6facc66fce9cf7706c645f4a8db84601d051b4cf0fa2b0589fbe865b5c
// input: apps/web/app/sso/[provider]/page.tsx fd34930f90d675b52341e38b24b81dd11ee6927b07fba100795a7406f63b748a
// input: apps/web/app/sso/auth/page.tsx da8aae919be02a23b2674f4e69a1ac38aaa6f53e854c63eb7d0eebb86ff01774
// input: apps/web/app/sso/dingtalk/page.tsx 64f99922068bb205c61f970f25e60d57130099226a50b9e87cdda19264463459
// input: apps/web/app/sso/login/page.tsx 21481e01d3da5a4832d7862a1e6fef62bcedd41cfdee76c0da05580892053077
// input: apps/web/app/sso/mobile-auth/page.tsx d5a998e445c5b8efb2cc3ec3797807a5ee5af908c7dddb64141c40c1ecae5e95
// input: apps/web/app/sso/redirect/page.tsx 1a108c9e49e7f97987dc4c2cda156bc9d47187ea98d5ada54d834a0d7be0128c
// input: apps/web/app/sso/register/page.tsx da8aae919be02a23b2674f4e69a1ac38aaa6f53e854c63eb7d0eebb86ff01774
// input: apps/web/app/sso/wecom/page.tsx 35efcf616fc264c76204fb3d155f464682cd239b37965652b930391e0e7144b6
// input: apps/web/app/status/page.tsx df2477c6fdbbcfd21c879040566b552a9a439be0b20ad7c49c255b83e70cb47d
// skipped: excludedTopSegments(sso|h5|api)=9 pages; duplicatePaths(保留先扫描到的)=0
// generatedAt: 2026-12-22T06:21:24.916Z
// IHUI-GEN-PIN-END

export const UI_ROUTES: { path: string; param: boolean; group: string }[] = [
  { path: '/', param: false, group: '' },
  { path: '/a2a', param: false, group: 'a2a' },
  { path: '/about', param: false, group: 'about' },
  { path: '/account-pool', param: false, group: 'account-pool' },
  { path: '/activities', param: false, group: 'activities' },
  { path: '/activities/:slug', param: true, group: 'activities' },
  { path: '/admin', param: false, group: 'admin' },
  { path: '/admin/agent-rules', param: false, group: 'admin' },
  { path: '/admin/agents', param: false, group: 'admin' },
  { path: '/admin/agents/categories', param: false, group: 'admin' },
  { path: '/admin/agents/examine', param: false, group: 'admin' },
  { path: '/admin/agreements', param: false, group: 'admin' },
  { path: '/admin/ai-cost', param: false, group: 'admin' },
  { path: '/admin/ai-feed', param: false, group: 'admin' },
  { path: '/admin/ai-metrics', param: false, group: 'admin' },
  { path: '/admin/ai-models', param: false, group: 'admin' },
  { path: '/admin/ai-pricing', param: false, group: 'admin' },
  { path: '/admin/ai-skills', param: false, group: 'admin' },
  { path: '/admin/ai-world/sites', param: false, group: 'admin' },
  { path: '/admin/announcements', param: false, group: 'admin' },
  { path: '/admin/articles', param: false, group: 'admin' },
  { path: '/admin/asks', param: false, group: 'admin' },
  { path: '/admin/auth-user-vip', param: false, group: 'admin' },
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
  { path: '/admin/crew/:id', param: true, group: 'admin' },
  { path: '/admin/customer-service', param: false, group: 'admin' },
  { path: '/admin/demand-audit', param: false, group: 'admin' },
  { path: '/admin/demand-audit/:id', param: true, group: 'admin' },
  { path: '/admin/demand-square/:id', param: true, group: 'admin' },
  { path: '/admin/distribution', param: false, group: 'admin' },
  { path: '/admin/distribution/orders', param: false, group: 'admin' },
  { path: '/admin/distribution/rules', param: false, group: 'admin' },
  { path: '/admin/distribution/settlements', param: false, group: 'admin' },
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
  { path: '/admin/edu/course/categories', param: false, group: 'admin' },
  { path: '/admin/edu/course/chapters', param: false, group: 'admin' },
  { path: '/admin/edu/course/pay', param: false, group: 'admin' },
  { path: '/admin/edu/course/trash', param: false, group: 'admin' },
  { path: '/admin/edu/exam', param: false, group: 'admin' },
  { path: '/admin/edu/exam/arrangements', param: false, group: 'admin' },
  { path: '/admin/edu/exam/categories', param: false, group: 'admin' },
  { path: '/admin/edu/exam/grades', param: false, group: 'admin' },
  { path: '/admin/edu/exam/questions', param: false, group: 'admin' },
  { path: '/admin/edu/exam/ranking', param: false, group: 'admin' },
  { path: '/admin/edu/exam/records', param: false, group: 'admin' },
  { path: '/admin/edu/finance', param: false, group: 'admin' },
  { path: '/admin/edu/finance/invoices', param: false, group: 'admin' },
  { path: '/admin/edu/finance/statistics', param: false, group: 'admin' },
  { path: '/admin/edu/learn', param: false, group: 'admin' },
  { path: '/admin/edu/learn/community', param: false, group: 'admin' },
  { path: '/admin/edu/learn/homework', param: false, group: 'admin' },
  { path: '/admin/edu/learn/maps', param: false, group: 'admin' },
  { path: '/admin/edu/learn/materials', param: false, group: 'admin' },
  { path: '/admin/edu/learn/plan', param: false, group: 'admin' },
  { path: '/admin/edu/learn/recorded', param: false, group: 'admin' },
  { path: '/admin/edu/learn/records', param: false, group: 'admin' },
  { path: '/admin/edu/learn/remind', param: false, group: 'admin' },
  { path: '/admin/edu/learn/signup-batch', param: false, group: 'admin' },
  { path: '/admin/edu/learn/signup-batchlesson', param: false, group: 'admin' },
  { path: '/admin/edu/learn/topics', param: false, group: 'admin' },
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
  { path: '/admin/exchange-rates', param: false, group: 'admin' },
  { path: '/admin/feedbacks', param: false, group: 'admin' },
  { path: '/admin/fiat-account', param: false, group: 'admin' },
  { path: '/admin/gen-apps/reports', param: false, group: 'admin' },
  { path: '/admin/gen-ui', param: false, group: 'admin' },
  { path: '/admin/gen-ui/ai', param: false, group: 'admin' },
  { path: '/admin/gen-ui/audit-ledger', param: false, group: 'admin' },
  { path: '/admin/gen-ui/drift', param: false, group: 'admin' },
  { path: '/admin/gen-ui/preview', param: false, group: 'admin' },
  { path: '/admin/gen/:specId', param: true, group: 'admin' },
  { path: '/admin/hr-approval', param: false, group: 'admin' },
  { path: '/admin/hr-attendance', param: false, group: 'admin' },
  { path: '/admin/hr-data', param: false, group: 'admin' },
  { path: '/admin/hr-lifecycle', param: false, group: 'admin' },
  { path: '/admin/i18n-dashboard', param: false, group: 'admin' },
  { path: '/admin/i18n-dashboard/compare', param: false, group: 'admin' },
  { path: '/admin/i18n-dashboard/missing', param: false, group: 'admin' },
  { path: '/admin/im-channels', param: false, group: 'admin' },
  { path: '/admin/invoices/applications', param: false, group: 'admin' },
  { path: '/admin/invoices/titles', param: false, group: 'admin' },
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
  { path: '/admin/meta-learner', param: false, group: 'admin' },
  { path: '/admin/model-pricing', param: false, group: 'admin' },
  { path: '/admin/model-pricing-console', param: false, group: 'admin' },
  { path: '/admin/monetization', param: false, group: 'admin' },
  { path: '/admin/monitor/alerts', param: false, group: 'admin' },
  { path: '/admin/monitor/funnel', param: false, group: 'admin' },
  { path: '/admin/monitor/panels', param: false, group: 'admin' },
  { path: '/admin/news', param: false, group: 'admin' },
  { path: '/admin/news/categories', param: false, group: 'admin' },
  { path: '/admin/oauth/apps', param: false, group: 'admin' },
  { path: '/admin/oauth/audit', param: false, group: 'admin' },
  { path: '/admin/oauth/tokens', param: false, group: 'admin' },
  { path: '/admin/online-users', param: false, group: 'admin' },
  { path: '/admin/orders', param: false, group: 'admin' },
  { path: '/admin/oss', param: false, group: 'admin' },
  { path: '/admin/oss-config', param: false, group: 'admin' },
  { path: '/admin/point', param: false, group: 'admin' },
  { path: '/admin/point/records', param: false, group: 'admin' },
  { path: '/admin/point/rules', param: false, group: 'admin' },
  { path: '/admin/points-mall', param: false, group: 'admin' },
  { path: '/admin/post', param: false, group: 'admin' },
  { path: '/admin/private-letters', param: false, group: 'admin' },
  { path: '/admin/promotion-rule', param: false, group: 'admin' },
  { path: '/admin/providers-health', param: false, group: 'admin' },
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
  { path: '/admin/shop/withdrawals', param: false, group: 'admin' },
  { path: '/admin/signin-rule', param: false, group: 'admin' },
  { path: '/admin/site-map', param: false, group: 'admin' },
  { path: '/admin/sms', param: false, group: 'admin' },
  { path: '/admin/sms-receive', param: false, group: 'admin' },
  { path: '/admin/sms/operations', param: false, group: 'admin' },
  { path: '/admin/social-insurance', param: false, group: 'admin' },
  { path: '/admin/statistics', param: false, group: 'admin' },
  { path: '/admin/system/login-logs', param: false, group: 'admin' },
  { path: '/admin/system/operation-logs', param: false, group: 'admin' },
  { path: '/admin/tags', param: false, group: 'admin' },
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
  { path: '/admin/user-margin', param: false, group: 'admin' },
  { path: '/admin/user-stat', param: false, group: 'admin' },
  { path: '/admin/users', param: false, group: 'admin' },
  { path: '/admin/video-logs', param: false, group: 'admin' },
  { path: '/admin/vip-enterprise-leads', param: false, group: 'admin' },
  { path: '/admin/vip-funnel', param: false, group: 'admin' },
  { path: '/admin/visit-tracking', param: false, group: 'admin' },
  { path: '/admin/visit-trend', param: false, group: 'admin' },
  { path: '/admin/wechat-hub', param: false, group: 'admin' },
  { path: '/admin/workflows', param: false, group: 'admin' },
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
  { path: '/agreement/:type', param: true, group: 'agreement' },
  { path: '/ai-career', param: false, group: 'ai-career' },
  { path: '/ai-generation', param: false, group: 'ai-generation' },
  { path: '/ai-generation/video-tasks', param: false, group: 'ai-generation' },
  { path: '/ai-skills', param: false, group: 'ai-skills' },
  { path: '/ai-skills/:id', param: true, group: 'ai-skills' },
  { path: '/all', param: false, group: 'all' },
  { path: '/app-permissions', param: false, group: 'app-permissions' },
  { path: '/app-square', param: false, group: 'app-square' },
  { path: '/app-square/authors/:userId', param: true, group: 'app-square' },
  { path: '/apple/callback', param: false, group: 'apple' },
  { path: '/apps', param: false, group: 'apps' },
  { path: '/apps/:appId/:[...pagePath]', param: true, group: 'apps' },
  { path: '/apps/:appId/data/:collectionKey', param: true, group: 'apps' },
  { path: '/apps/:appId/settings', param: true, group: 'apps' },
  { path: '/artifacts', param: false, group: 'artifacts' },
  { path: '/assets', param: false, group: 'assets' },
  { path: '/assets/bank-cards', param: false, group: 'assets' },
  { path: '/assets/recharge/fail', param: false, group: 'assets' },
  { path: '/assets/recharge/success', param: false, group: 'assets' },
  { path: '/automations', param: false, group: 'automations' },
  { path: '/available-channels', param: false, group: 'available-channels' },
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
  { path: '/cloud-run', param: false, group: 'cloud-run' },
  { path: '/comments', param: false, group: 'comments' },
  { path: '/commission/plan', param: false, group: 'commission' },
  { path: '/community', param: false, group: 'community' },
  { path: '/community/asks', param: false, group: 'community' },
  { path: '/community/asks/:id', param: true, group: 'community' },
  { path: '/community/asks/edit', param: false, group: 'community' },
  { path: '/community/asks/edit/:id', param: true, group: 'community' },
  { path: '/community/circles', param: false, group: 'community' },
  { path: '/community/circles/:id', param: true, group: 'community' },
  { path: '/community/circles/create', param: false, group: 'community' },
  { path: '/community/circles/post', param: false, group: 'community' },
  { path: '/community/circles/posts/:id', param: true, group: 'community' },
  { path: '/community/plaza', param: false, group: 'community' },
  { path: '/community/plaza/:id', param: true, group: 'community' },
  { path: '/community/plaza/new', param: false, group: 'community' },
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
  { path: '/developer/relay/usage', param: false, group: 'developer' },
  { path: '/developer/sandbox', param: false, group: 'developer' },
  { path: '/developer/settings', param: false, group: 'developer' },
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
  { path: '/earnings', param: false, group: 'earnings' },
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
  { path: '/finance-accounting', param: false, group: 'finance-accounting' },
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
  { path: '/hospital', param: false, group: 'hospital' },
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
  { path: '/news/ai-news', param: false, group: 'news' },
  { path: '/news/ai-world', param: false, group: 'news' },
  { path: '/news/ai-world/:id', param: true, group: 'news' },
  { path: '/news/ai-world/create', param: false, group: 'news' },
  { path: '/news/ai-world/edit/:id', param: true, group: 'news' },
  { path: '/news/ai-world/favorites', param: false, group: 'news' },
  { path: '/news/ai-world/share/:id', param: true, group: 'news' },
  { path: '/news/announcements', param: false, group: 'news' },
  { path: '/news/announcements/:id', param: true, group: 'news' },
  { path: '/news/articles', param: false, group: 'news' },
  { path: '/news/articles/:id', param: true, group: 'news' },
  { path: '/news/articles/edit', param: false, group: 'news' },
  { path: '/news/articles/hot', param: false, group: 'news' },
  { path: '/news/blog', param: false, group: 'news' },
  { path: '/news/blog/:slug', param: true, group: 'news' },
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
  { path: '/settings/agent-security', param: false, group: 'settings' },
  { path: '/settings/api-keys', param: false, group: 'settings' },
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
  { path: '/vip', param: false, group: 'vip' },
  { path: '/vip/details', param: false, group: 'vip' },
  { path: '/vip/enterprise', param: false, group: 'vip' },
  { path: '/vip/license', param: false, group: 'vip' },
  { path: '/vip/referral', param: false, group: 'vip' },
  { path: '/vip/refund', param: false, group: 'vip' },
  { path: '/voices', param: false, group: 'voices' },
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

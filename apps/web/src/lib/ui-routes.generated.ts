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
// sourceCommit: eee4ea46f3d691e9a64931cc421f5f6e099ad9fb
// inputsSha256: f11a9b1a35882ff4aaee07586240c9e2694446496254ba1d6d3ca80cc0e06de6
// input: apps/web/app/(auth)/apple/callback/page.tsx 89fcde351942f1e6cd19e976c3fec39222e80a77396a1d413d16f450d9f95cd8
// input: apps/web/app/(auth)/callback/page.tsx 5c520fe4b95ed2f55bc6ec9b171f5cdd1deab6834238931021082337e3fc26dd
// input: apps/web/app/(auth)/forgot-password/page.tsx ebf3e4b50c09d9871131b9fbdc5cddb79c0f9c73bc5775c5ce56dd08a0fa2443
// input: apps/web/app/(auth)/google/callback/page.tsx 778afef2ebe7dc574ecbccd2167821beeceafc85382cc082b3f6786d2c6b75be
// input: apps/web/app/(float)/company-float/page.tsx 1515b9021bc311a061e16918b71166f58fb35c5a26f96ee554f4c64e5f095adc
// input: apps/web/app/(float)/master-float/page.tsx db75ed5d8a949fb42faac4bbed14c257ed30bcac8ff5216a858a34b22af45872
// input: apps/web/app/(main)/a2a/page.tsx 88db18d320afb13a39caee09af8c2cc708cfbc7da62d68285dc436341cf71789
// input: apps/web/app/(main)/about/page.tsx e2c2819f124242e0d4e48cfb809c9e76fc2cf39369040d9f8ca6f60c45246666
// input: apps/web/app/(main)/account-pool/page.tsx fad11b6c4c00c7fbee475b09ae17cd46c5de42d7f8dde72d2f994a42bfa12e8b
// input: apps/web/app/(main)/activities/[slug]/page.tsx fa5f982a8331bf4ff999765de149ae077e3465a28474d546c208e0c6a6f2f6db
// input: apps/web/app/(main)/activities/page.tsx 0091bc2daf26a2daadc2e81530e45d27c810c3854c84e6e20d4457d4e632b34c
// input: apps/web/app/(main)/admin/agent-rules/page.tsx fa1d453783e854bf22d8d86481d194f233e3684b07081b6408ac1d6b7bb22f22
// input: apps/web/app/(main)/admin/agents/categories/page.tsx 9f8d31f5b63c5810a1ba2a773a92b128faa0427a32abe80bf61fb1ee49b92005
// input: apps/web/app/(main)/admin/agents/examine/page.tsx fc6b1c048fc7a8a966e323316e12afdb20644a2acffd834e18a381c1d5dca79b
// input: apps/web/app/(main)/admin/agents/page.tsx 9483d8fe7e88c0aa59d3e6a8f04136fbb189a7ceb912094b4822374ad6ff7c09
// input: apps/web/app/(main)/admin/agreements/page.tsx e48a4b588c97791113c9efb964c089123947fd503a262e4114b51464ed1edb7a
// input: apps/web/app/(main)/admin/ai-cost/page.tsx e1636ffbf7f66ab2ac9f4013e749cdd1eeadb80a3982fea96428acff5ed34096
// input: apps/web/app/(main)/admin/ai-feed/page.tsx c7be776b543b78338ffe5dd43066ae7f1960fc33d4cfabd1791da30f2493480b
// input: apps/web/app/(main)/admin/ai-metrics/page.tsx abfeafc3173dec5112b0d053489b0ddb7cd888a726e61d25063417ce71b00bdf
// input: apps/web/app/(main)/admin/ai-models/page.tsx 920c3c56eb8680e85a250518f35ab1fb8144fc9b6f03ad3ca60b0134aa77698f
// input: apps/web/app/(main)/admin/ai-pricing/page.tsx b4e52beb0a1ffbc52f51302c91c37abb0409ec29e4f788dfc5d0de130dfc5b66
// input: apps/web/app/(main)/admin/ai-skills/page.tsx c864be18c8995e2f7d9d1f1f13ddc4b1e5ca1bc5360c1003b5e860df6a239bd6
// input: apps/web/app/(main)/admin/ai-world/sites/page.tsx f9b7a0ac440e7f76c2182871fc77a4126cb481eda0fba341258989fba1c5c5b6
// input: apps/web/app/(main)/admin/announcements/page.tsx 6a016c10dea7e75b4c8ca7c0b68ca56c36e0826ea9c09638b8d3ac87ebe17ff5
// input: apps/web/app/(main)/admin/articles/page.tsx 77306f9d909ac321b0ad9e63038d77f117215c70efd6fd390cee2c29265843a9
// input: apps/web/app/(main)/admin/asks/page.tsx 32fd6fefc29e441f10e7f367fc1f59abd4aaf52cfa150b9d9773fb8dcc04c49a
// input: apps/web/app/(main)/admin/auth-user-vip/page.tsx faaa186be37ab40d8df8b47fc5ff7bb8cfeeac1680a40c475a55f31466826f33
// input: apps/web/app/(main)/admin/backend-health/page.tsx 5f93b2004b3ebd1a394f1cf9813fd8aca6eb4be4c4c84755a3842e8c55c7d1a5
// input: apps/web/app/(main)/admin/backup-jobs/page.tsx 1f6ef77fd8020bb5f888ab008ae1b5f1d3ba17dcd711726f9a190cc50fb06e72
// input: apps/web/app/(main)/admin/behavior-analytics/page.tsx 0ff12a756c81b5b61297d32992d4a9ea3fe35695cd39435f283e9a54695556be
// input: apps/web/app/(main)/admin/behavior/page.tsx 4c8018f553d7174b2e9565403cf7bbf6c98059469bf2126f0230be3854b496b1
// input: apps/web/app/(main)/admin/bi-dashboard/page.tsx 051aae60d4ff2fe595a4f3b03d71b8a66671d2a2d7016620551c822db56d16e5
// input: apps/web/app/(main)/admin/carousel/page.tsx 6bd992ff8533550a2ea76306b06b68441949bde164b87b74e254a6b71546c9a0
// input: apps/web/app/(main)/admin/channel-quota/page.tsx 85b3b49a1e332f9eda86986e96e52b5bc3520bd2425341b2df81894d328dc1b2
// input: apps/web/app/(main)/admin/circles/dynamics/page.tsx 2f72d5fdb37fd7f8af350396754181e26d640b200c00ec29f537b8646f201cd2
// input: apps/web/app/(main)/admin/circles/page.tsx 4f7b65b64091d46e58f3f57b2d529a72baece576148a66372ff00010f3874427
// input: apps/web/app/(main)/admin/comment-logs/page.tsx c6aba4c1ecc6f8d83fea9c88f1fbf16e28b2d91f6c234ae6288dde7fd3e1f23a
// input: apps/web/app/(main)/admin/comments/page.tsx dffdb0f88565603d291f4a7c982e72f253de34586f07a09f84bbad340f470dad
// input: apps/web/app/(main)/admin/configs/page.tsx 33f97579086828e65cd0d3998c3ccb33c07ce8d4c4bfb739b5c6f9302cf003d4
// input: apps/web/app/(main)/admin/crew/[id]/page.tsx f82e73834a671e4ffed1452e0c58fe5291cd024508158fef098dd783428cdcf3
// input: apps/web/app/(main)/admin/customer-service/page.tsx c9081e98f74f33e79e5bfaf47f715c80d4ebaa8eadcec4539d58832a823256f1
// input: apps/web/app/(main)/admin/demand-audit/[id]/page.tsx f82e73834a671e4ffed1452e0c58fe5291cd024508158fef098dd783428cdcf3
// input: apps/web/app/(main)/admin/demand-audit/page.tsx accbd5bedd8e68d8ec176d580f95303f5c233765bd044a7e66db0ad0ec02627f
// input: apps/web/app/(main)/admin/demand-square/[id]/page.tsx c7a7b4dba7bab933d016f4e314f508497ba399a8cf74771b6e130db9c287d00c
// input: apps/web/app/(main)/admin/distribution/orders/page.tsx 841f3928abdad54261acf7938322ea8bf40a7994eb348b189a36c9c5e42d7090
// input: apps/web/app/(main)/admin/distribution/page.tsx d968ea56281b7db23207f4439e3b60a866b1305f0b865660948751fa51032096
// input: apps/web/app/(main)/admin/distribution/rules/page.tsx 215abc0e65cc1368270f1f4200347905360a90c5317da9dbed1e0a95cba1d33a
// input: apps/web/app/(main)/admin/distribution/settlements/page.tsx 0614a9a455ef5df93d0bd872fd7e0cb2b708600f0a2408e9d60ce25ad98c1b7e
// input: apps/web/app/(main)/admin/downloads/page.tsx 5699af85cd7e8abb64a1e0912f0c9765f314a8eb80311b52298f22ce5af9f6d6
// input: apps/web/app/(main)/admin/edu-settings/page.tsx 6691e6910993300e8d039ea6404afb4c9abe8237aee3b58f8e084d732e93f7c1
// input: apps/web/app/(main)/admin/edu/answer/card/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/admin/edu/answer/online/page.tsx 21e289fa1ecbaba9679fd9d6b9098b90bed1008b6a13c13b7ec4c7742c718d38
// input: apps/web/app/(main)/admin/edu/answer/programming/page.tsx 945d9636b6bd7084860854a75324ba5ba63ef5b21ec01f119823e5df336b586c
// input: apps/web/app/(main)/admin/edu/certificate/issued/page.tsx 22c87e08e911e61f661b184e2f8d81bad3965f3b63930ad5ffad5e9b9be5ce51
// input: apps/web/app/(main)/admin/edu/certificate/page.tsx f499295ba5a9c8235afd312f7dccaa0a7b5963c61db03eb9e869c1f3ee18b784
// input: apps/web/app/(main)/admin/edu/certificate/templates/page.tsx a3eef76ac6546b0d6c391c5baa17e100d25b25461089fc4f28412630923485ac
// input: apps/web/app/(main)/admin/edu/class/members/page.tsx 5a22fc83d6919bd38c10b4f7e20fc9d1bbf995123784e2c59e26b649757de861
// input: apps/web/app/(main)/admin/edu/class/page.tsx e6c010548053423f25f609d3c7f5f895e20c06be9b4164b83d3bc5c96f2c9776
// input: apps/web/app/(main)/admin/edu/class/schedule/page.tsx 000d6924632509408484ff389fb3f2d7c8047c9b4497341d4511030d630128ed
// input: apps/web/app/(main)/admin/edu/course/categories/page.tsx 3ce76a9427b29518ddc4c7580fa364e2d462659733116e3b45999e87549a3e6e
// input: apps/web/app/(main)/admin/edu/course/chapters/page.tsx 055bc57c54413be88e12c81983331734c5b4247d3b3a643ce1cd2b04d044551d
// input: apps/web/app/(main)/admin/edu/course/page.tsx 566e9de2845c0c054a893a60a29f9544a0cf263e98c7a1da073ed6a20770e83d
// input: apps/web/app/(main)/admin/edu/course/pay/page.tsx 0b4737fd92b5884ea51c63dc023ee5b5715ece2542067728aaba3b36325f7eb2
// input: apps/web/app/(main)/admin/edu/course/trash/page.tsx 8306e54428939d5c52fc3a8aa81dd47598ae4124c9d4ad948328a0201f771ec6
// input: apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx 2da15f77f7f48cd89840a2d9c7867d7f3c25bb6da8b52eade198698ef70c5ad7
// input: apps/web/app/(main)/admin/edu/exam/categories/page.tsx 1f655c33d4728664c29de6f2504472697d426e1a1eff85a70f78804541ac0b3f
// input: apps/web/app/(main)/admin/edu/exam/grades/page.tsx e6f9a8cf64a79b20b368076f472bb878f162c776833a92d58bff475bc73bbb7c
// input: apps/web/app/(main)/admin/edu/exam/page.tsx 3ff4468e59bccc0bc75105b7d82d2ca812f3e9f8be5d64fb4a424158c508f095
// input: apps/web/app/(main)/admin/edu/exam/questions/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/admin/edu/exam/ranking/page.tsx 279b66ee9f245f983c7f4e8e361aec4fb2b123c3f1bddb2c85089bb4b2494b82
// input: apps/web/app/(main)/admin/edu/exam/records/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/admin/edu/finance/invoices/page.tsx 8dffc1595bb10aba66669d60e7294b5e4ad7639ad428bd72438e15e64c69ade6
// input: apps/web/app/(main)/admin/edu/finance/page.tsx 7ae8d7672c8e90e0b78e5adb67398605719f07f0b6958112f3d4b2eaeb4fcf27
// input: apps/web/app/(main)/admin/edu/finance/statistics/page.tsx 3579543432af00e9ac506049b48edfc555c5d127039c1590f937b95b8b7001f7
// input: apps/web/app/(main)/admin/edu/learn/community/page.tsx 18bcb6cc6db814d848616cb62bcaaf13261c0a96ec3bf77df8a6afcbaef37f11
// input: apps/web/app/(main)/admin/edu/learn/homework/page.tsx 53f98cf32e52bfcf1bc39fabfefd6a04d8f3b3515c06e4373e6b5288437be412
// input: apps/web/app/(main)/admin/edu/learn/maps/page.tsx ce1f5ef7cbcfa6a8c6d1cfb1d8d8b6049d4713222401f8325abb4555e342e762
// input: apps/web/app/(main)/admin/edu/learn/materials/page.tsx 86b388ac500776fd3fc082a0411401bea226628a15962f76bd0ede293d0ef20d
// input: apps/web/app/(main)/admin/edu/learn/page.tsx 18db1089b130d81105a3c489c1bd7817cf5e5b66400243a518b63447eafb9198
// input: apps/web/app/(main)/admin/edu/learn/plan/page.tsx 52094cde37a5e5512cf19cad937e7d4b0b26c6bb66a24f12af8ab4d8bed1ac49
// input: apps/web/app/(main)/admin/edu/learn/recorded/page.tsx f18d9f45ce947842aba767ad2eceac498dd7379ec6bb157074f35ac0d567df76
// input: apps/web/app/(main)/admin/edu/learn/records/page.tsx d119e8a27f474d6f00db38b7d74880819b452c7e93dca9dc58bfc516c9789a11
// input: apps/web/app/(main)/admin/edu/learn/remind/page.tsx af23587d0253e27566a1a08460e257c84b783da430dd3101759545a4b0b89f68
// input: apps/web/app/(main)/admin/edu/learn/signup-batch/page.tsx 9d498e367317b835d574fdfb0bfe55396e2f156c977010bec7e531eb0e1f0a28
// input: apps/web/app/(main)/admin/edu/learn/signup-batchlesson/page.tsx f0c5585fdb79267a20e8f1798f9dc49d11494ee766b1b52234272a443dad2d3d
// input: apps/web/app/(main)/admin/edu/learn/topics/page.tsx 83083d7bd760c64998a48abd200313d4eb1ca7b281ec612e67150cce289eb8f7
// input: apps/web/app/(main)/admin/edu/page.tsx e07b593c569c009d1d4d6cbc72906b967568e3f6b756878821d2b603b29efd4f
// input: apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx b823506c52280cf3be3e8ee4f7942a1968e42fd75fdaed441904bdcef2e17687
// input: apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx 4f3a4ba1cf88389bd22a24f621f95f501917d675ebab612d56916309615e20d5
// input: apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx 68490a228ed4c26871ea7b13eeefe43a3f059befe556b8c589a03f7a40ac35ce
// input: apps/web/app/(main)/admin/edu/reports/signup/page.tsx 5d94e796ceb4759f3d77a3f859f54954d9ecdf5a19e51213572fc25bc08179f5
// input: apps/web/app/(main)/admin/edu/student/detail/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/admin/edu/student/levels/page.tsx 0dc3e1f097c586e2f682903797307138691fe1e2382a2a343213c3cdbc649d38
// input: apps/web/app/(main)/admin/edu/student/page.tsx 6559f6c7b8d2fbaacdd7f810333775b51826cf793d63e78a3605a7fed1b06f3f
// input: apps/web/app/(main)/admin/edu/teacher/detail/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/admin/edu/teacher/page.tsx 9a9d5c2c82a3c93f6e7c4701abf44551c01ac494a5456bab574b731de1ea1b3b
// input: apps/web/app/(main)/admin/edu/teacher/review/page.tsx 7b34441d1eaf6eb960fba3ecb000cbbe5ee95e13386710322f2d162c46364a2b
// input: apps/web/app/(main)/admin/exchange-rates/page.tsx 64795259babfa8dd27b05bdc9d441f50f2040c3d11113f40078762f44008b675
// input: apps/web/app/(main)/admin/feedbacks/page.tsx cf100bd467be8b039273efbbb080a321d38178b9e1d4bc970c3acb7fcbcaacc0
// input: apps/web/app/(main)/admin/fiat-account/page.tsx ef6d18a990564991f6548a1f92ee1ca795138dacbf7cbe208982df52ab044d03
// input: apps/web/app/(main)/admin/gen-apps/reports/page.tsx 6b979019a76134c28ebd98bac379abc039cc509faea134e18530f40b2273cdc1
// input: apps/web/app/(main)/admin/gen-ui/ai/page.tsx d93a2f46b8603bec82ced0f8162d83a830129b51cb13cb66ee0703ea560d5636
// input: apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx 63f14ee46d2f125be24b183ff03c9a20f4d0f7ba121df92542854d573175cfab
// input: apps/web/app/(main)/admin/gen-ui/drift/page.tsx 7948ecbebfd6a10e18f65b3030defeb1f82375bbb909c8ef033aa2527a0888bd
// input: apps/web/app/(main)/admin/gen-ui/page.tsx e5c41a3d8d24e4a07d511cfae00aa31ef478a82841f842ceec1c45f1b9c97265
// input: apps/web/app/(main)/admin/gen-ui/preview/page.tsx 329989292be2130ed497d69ab98ba06702ceb79dea3896e53d52a3883ef8b8e1
// input: apps/web/app/(main)/admin/gen/[specId]/page.tsx 53c7dc6676b26159a24f89742e1085ee7e1f5eb4a42bc3065df8523c03bb64ca
// input: apps/web/app/(main)/admin/hr-approval/page.tsx 766ffdb4dc1e8a05d427cb5d2bf5ef556d02dc3e6dcb73a01ec42b43107e85e8
// input: apps/web/app/(main)/admin/hr-attendance/page.tsx b242f6e7bc3f6e8804fe4a0a1e16be03cf9ad6c260aa254ae40476b535f1012a
// input: apps/web/app/(main)/admin/hr-data/page.tsx c66f97158261e3478adc43e5aeb74223031bdbf39135c3d446968aef9251018e
// input: apps/web/app/(main)/admin/hr-lifecycle/page.tsx c54f8b4a014a688eaf4e85a0bd9633ff76b66dd5b069a129db40834692777b75
// input: apps/web/app/(main)/admin/i18n-dashboard/compare/page.tsx b154d29417724de5494d4d3d0e9129564ca5eac1c35fe8cc0c6323d2eb83029a
// input: apps/web/app/(main)/admin/i18n-dashboard/missing/page.tsx a5510e15e86fc68a1ab7c5b1c89a018b478cc76f9a252d66ded119eed5a1f590
// input: apps/web/app/(main)/admin/i18n-dashboard/page.tsx 89bd544830b03ee245184eb17256d5ae8e9b4b79d9acd9b5a6060783456ff5be
// input: apps/web/app/(main)/admin/im-channels/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/admin/invoices/applications/page.tsx ac1970142a230fcafbb057afd8b165ade2b076552cdfbea101aabea2e06edd75
// input: apps/web/app/(main)/admin/invoices/titles/page.tsx 8e809c278aab302b6be35353d081b444dfc42708cb63f729b3962cdf7f95c004
// input: apps/web/app/(main)/admin/live/categories/page.tsx 79a1cc0d600581d79efe1e5eae26dda54b56022bb74b0c14a35dc2d30e72a892
// input: apps/web/app/(main)/admin/live/lecturers/page.tsx 3a2cd548bb7b0181dc5c3867d34546096e76dec5d2ee549b1e22e7e00ef86db6
// input: apps/web/app/(main)/admin/live/page.tsx e7b2add9fbe4ac9c441f411163e709b275070026e9201fa5c9b827bad7e7d8be
// input: apps/web/app/(main)/admin/logs/page.tsx a08402a6ab077de11152a92ca3821340f4dc9eaef50bb3b3b4a7a27f0ea66549
// input: apps/web/app/(main)/admin/lottery/page.tsx c47db2cf17adc19119dff3c2fd9c455b95ab195d181512c2048317d6136265f8
// input: apps/web/app/(main)/admin/member-groups/page.tsx 5208b3ea06fd5f51c7cd9690158af6ff3492479d4047f8da443abef8f9325a56
// input: apps/web/app/(main)/admin/member/blacklist/page.tsx fd43df41db3e006be4d76435a7a9e7c66d76b2394933725a5f3a79ccfc35be70
// input: apps/web/app/(main)/admin/member/companies/page.tsx 1711ed00a7e528277b70323350649c689c65a7507f797260e2c7d69ec34285fe
// input: apps/web/app/(main)/admin/member/company-types/page.tsx d364fc0637d6b2bff8fa2a56eae5a568ed9cbb739061e9742247ee777f8e20c7
// input: apps/web/app/(main)/admin/member/departments/page.tsx 28ec7ab0749406a0c2f03d125c55100df69a64364351438853fc0b619bddbaa2
// input: apps/web/app/(main)/admin/member/logs/page.tsx 3cf3380c284d969af5b0278975a951b40a6b2c2a9c0ead2d2e3a839a2fcc93be
// input: apps/web/app/(main)/admin/member/unaudited/page.tsx 4118a478c957c3c3fd6525fe00d461667e2bf64044933f17537daf28c98ff24d
// input: apps/web/app/(main)/admin/members/levels/page.tsx 51501b24752fd426c511f040db159db1f32b956e0dd85da372e2c98177ea33da
// input: apps/web/app/(main)/admin/members/page.tsx 3e2b535f03d4a692eb34f7bb40d5b8e6fa9c9ba4d3c86a65e91817ff24761dc1
// input: apps/web/app/(main)/admin/menu-permission/page.tsx 24837508067b066b17e48285bc722642cb68fa3ffcf54e2597ac2aa4ff669a5c
// input: apps/web/app/(main)/admin/menu/page.tsx e0e7f336a9254ec49617f83584a41bbe5c629aaf33dd9ed1b7f93e5ac013e567
// input: apps/web/app/(main)/admin/meta-learner/page.tsx ebe27443c9f0f591fc825e9fcfa4cd4dd26859d20382495a82e8af56150d4b29
// input: apps/web/app/(main)/admin/model-pricing-console/page.tsx 65bd30fc19d186c4c802723b9bae387a21cf0848371336396292ae72a8b703be
// input: apps/web/app/(main)/admin/model-pricing/page.tsx 705236d5ac94e57a3dbe4f24e6d22ea4d2230e576b25c2891d0162b613f1cf35
// input: apps/web/app/(main)/admin/monetization/page.tsx 6f4a18ab75e4ef81b24b9e17594737fa7e802d1251d40cde48a1681aa0c1c0f2
// input: apps/web/app/(main)/admin/monitor/alerts/page.tsx d8955ff63d4adfe90fadfc78cba4348d3b3e81e015809a25a1db48d667ba0558
// input: apps/web/app/(main)/admin/monitor/funnel/page.tsx 505b1753fbb0be82e309f65ec3e8c74046a28fda67c8a5c9488b12c5c93f21df
// input: apps/web/app/(main)/admin/monitor/panels/page.tsx 19ad8f4e951c08e5eb8884ce9a565f69dbbe40fbc5d73256a27d934cc1ab3b47
// input: apps/web/app/(main)/admin/news/categories/page.tsx 1d75475391850a660290ffd021ad2a140f4c84a6418ef73a9a9039d5c698e26a
// input: apps/web/app/(main)/admin/news/page.tsx 828a60d6bd476587b22a05e4b418ad8b23d3188786bcb4af5f107204d3c9f58e
// input: apps/web/app/(main)/admin/oauth/apps/page.tsx eda03f6d94de2cbbbbc04bd8d6cead91462cc0b9effe0bfb126ca167de0573c4
// input: apps/web/app/(main)/admin/oauth/audit/page.tsx 5d8e43fdcf5c9d0394c4c4ce40f54fe0ee732fd8c39480edb3158cce5b077e6c
// input: apps/web/app/(main)/admin/oauth/tokens/page.tsx 1eb31990a22e9247061d26c62077301d113ed7be8bd942808288f9cd930837a8
// input: apps/web/app/(main)/admin/online-users/page.tsx 5923e28e5c3b5864c36160fec492519def58861f20e9751a604e3d9a01c935b4
// input: apps/web/app/(main)/admin/orders/page.tsx 8f6827007f92fc235e4b24b3676a84b8c37331c1d938e8e08bc2e1439543c34b
// input: apps/web/app/(main)/admin/oss-config/page.tsx af9d3ca9674aa87b5db32181430790b736323fb8ce19273fe61f1162f8f2024b
// input: apps/web/app/(main)/admin/oss/page.tsx b7f500ae13f4e39beba96eb2db2a1d9744ab66bc836b1a938ef0d9efc17fb15f
// input: apps/web/app/(main)/admin/page.tsx b226ee2f211cb22ef93439070600d23ec984c6f9461cdb72e9a53681e8277a33
// input: apps/web/app/(main)/admin/point/page.tsx d749cf895f65415d0f9692719ca221bdb8fdd240fa382c9724b3ba42e2813605
// input: apps/web/app/(main)/admin/point/records/page.tsx a787d62f9d1a8ac402213d45b469555a5f653ea7f2fa6b93d0e3dd2f62b7c01d
// input: apps/web/app/(main)/admin/point/rules/page.tsx 6a4e206819f5db1a3650af1569a64ebb4053a30fcf38c99231c02fabab1fa90d
// input: apps/web/app/(main)/admin/points-mall/page.tsx 8ab14aa0c86574e6a1b1fbd78bcecef38ba855bf50b128d1cdc82cfe13ac4e8b
// input: apps/web/app/(main)/admin/post/page.tsx 467c4471726716791f304b58eccec7a07109e4f33f4a2cd224a49704be77c2db
// input: apps/web/app/(main)/admin/private-letters/page.tsx d6653c48b2b37b0e14660ba07ae8327f230757723446dccb583d1ca68cd47fc4
// input: apps/web/app/(main)/admin/promotion-rule/page.tsx 337d9bccd32059c1c5fcaae24fe1c6372d09d5f8c1af4f872308695e9f13f220
// input: apps/web/app/(main)/admin/providers-health/page.tsx d04f85ca59dc403ea5c10e151aa05a3b8ea5fb0d7ac7225428fd5bedab743034
// input: apps/web/app/(main)/admin/refund/[id]/page.tsx f82e73834a671e4ffed1452e0c58fe5291cd024508158fef098dd783428cdcf3
// input: apps/web/app/(main)/admin/refund/page.tsx b03ae35cf2f286cbeffe685ddcd17bc700c5612ed11ae19947348c255ccfb0a5
// input: apps/web/app/(main)/admin/relay-param-ops/page.tsx 7a9aeb63f8836a848b6f76c6e8ab6726435abdd4167e60cc6854d3dda599bdc3
// input: apps/web/app/(main)/admin/relay/account-pool/page.tsx 20523939b15fb088f5eb8bd6a60adef3f4396345ffb372cdbd6df9a23f59cbb2
// input: apps/web/app/(main)/admin/relay/alert-rules/page.tsx e908c4f618b34f45f356fa34c89c666a2fce720b0aa2aa439ad21636ddc846c4
// input: apps/web/app/(main)/admin/relay/auth-sessions/page.tsx 5811df987704cbe51c09c085542a5c464a50c374d9d7e4f74e74a3868fe111bf
// input: apps/web/app/(main)/admin/relay/capacity/page.tsx e7febd454bfcd1fce88f4a09768cac2587eab575e6a2b2029452ae8b69b542cc
// input: apps/web/app/(main)/admin/relay/channels/page.tsx 634412ccc320bc41da3d12eccfb4d96bc16a23529e0b9aae56217739b2fb0c92
// input: apps/web/app/(main)/admin/relay/data-management/page.tsx d2191419fea93bd9da98db36b2adbd88d16623f26baf339802339f28bbada52e
// input: apps/web/app/(main)/admin/relay/discovery/page.tsx 32610d91536a0703a1e9183afa9912293f6688bffb7bb3c47cef83c0ff4ee20c
// input: apps/web/app/(main)/admin/relay/enterprise/page.tsx 694da7fddb5baa916f7bb8fa14ab699794e140ccc5437fd992dc881eb59cc9c0
// input: apps/web/app/(main)/admin/relay/error-rules/page.tsx 6a23ea770cbf37ff2d929ca5404ff10eee2fbd3a573d3c6355a95fed626f901d
// input: apps/web/app/(main)/admin/relay/insights/page.tsx dc547143a35aff3f88c941cdc5b0ce1caece7f53dd73d31cfe1d5b544ac768aa
// input: apps/web/app/(main)/admin/relay/key-pool/page.tsx 8e5ea336b595c0c08f9eec28c63b02a8fc60e1b4efb7b768508873d15c3d8eb2
// input: apps/web/app/(main)/admin/relay/key-scheduling/page.tsx 0690ca4245d73e754592cd08a8aa0f06cdddd0186ab781fc18866e7556f073ef
// input: apps/web/app/(main)/admin/relay/logs/page.tsx 303ba2436a8ac8ee574701707d71ca8baaf8dd7c140d311bfe08ee3ff02ed813
// input: apps/web/app/(main)/admin/relay/models/page.tsx b2ed76ea52b0f9e50421199292aef7c40f0dc2f6efcbea55b9e36f040b750fbb
// input: apps/web/app/(main)/admin/relay/overview/page.tsx 82c5a90cf658e3933df16764d8a5b1434bec141da15a9c41645f9218189dc839
// input: apps/web/app/(main)/admin/relay/page.tsx eddc5c4ac83f15eef2d401bf1612cddb7a602af9fd498159ec89c42fe81413f2
// input: apps/web/app/(main)/admin/relay/peak-pricing/page.tsx b8da10917dc15fbef7b8d148b0dd2a629a93ce49f946460c4c4d920c1b88c2cf
// input: apps/web/app/(main)/admin/relay/plugins/page.tsx feea91a05526fa3d7b5007ff1cceff42e72de28b009dd4c6cc3ebb0d38ede832
// input: apps/web/app/(main)/admin/relay/prompt-audit/page.tsx 431f26929d39b42793f7d7dcd7e83adfbc4a0bc28d589b645c26d4c3751046c0
// input: apps/web/app/(main)/admin/relay/tasks/page.tsx acda5ede0eeb6c30d98f95ada0dde479a4925b5c82f746a84d936b0e9d41a27a
// input: apps/web/app/(main)/admin/relay/user-attributes/page.tsx 776f71f91786fcd9ee40164af6279568e40ff20c2eb5f112abb32fdcbc2df5f3
// input: apps/web/app/(main)/admin/resources/categories/page.tsx 5af796cf40f01c11940a753a905928e27857f80e742a562ebeba8bea6a6c9f79
// input: apps/web/app/(main)/admin/resources/page.tsx 772385b3ac8dd0325812c5680a9a68cfb20abcde821c7c84fba9d02d9505da75
// input: apps/web/app/(main)/admin/resources/product-categories/page.tsx 0e9c8d31b022264bd6d4f30b67c57feb360afbefb3ebdf04a75a81134f32ccfb
// input: apps/web/app/(main)/admin/resources/products/page.tsx 79518ee48dc7502126444ee709635b6805f42fc0ae99a2c4049a87769729fb71
// input: apps/web/app/(main)/admin/resources/tags/page.tsx eb15311ac37ed17bfdd24b8168b87878459d1120b4fb7c55e032864de4a8b57d
// input: apps/web/app/(main)/admin/revenue-stat/page.tsx b8090014bec0c04f8a27cdf31556f4b5f888fbe3bec99632150619e3b3c3ae0b
// input: apps/web/app/(main)/admin/saas/[slug]/backups/page.tsx fa5f982a8331bf4ff999765de149ae077e3465a28474d546c208e0c6a6f2f6db
// input: apps/web/app/(main)/admin/saas/[slug]/page.tsx fa5f982a8331bf4ff999765de149ae077e3465a28474d546c208e0c6a6f2f6db
// input: apps/web/app/(main)/admin/saas/certificates/page.tsx a5c7e940c3d53de99dcffe9528d8ebac8acf8c7338e998449bef435acb1b398c
// input: apps/web/app/(main)/admin/saas/metrics/page.tsx ecbd115d1955514dca5606f8c841f641391184c26798605592077e0df4cbd37f
// input: apps/web/app/(main)/admin/saas/page.tsx 3a9c7d4bf00002ceb99180ce2f20ef62ab1690be5367583b5b8b8cc1a52d6070
// input: apps/web/app/(main)/admin/schedule/logs/page.tsx ba42442a380085cbd1985c8aaf4fe031c8eaa056b252cdabeccfd816f451d9a7
// input: apps/web/app/(main)/admin/schedule/page.tsx 8e869229dfda6649044b76b561a6ba15005f63b36fc3c7e618e69ee483560150
// input: apps/web/app/(main)/admin/search-hot-words/page.tsx 54a926a84f393ea73e66e2723c04bd4ae7a8919bbfa6bca420daf55cbf768230
// input: apps/web/app/(main)/admin/security/anomalies/page.tsx 016ff2183db8a54104744713dc01b230eb0e610ac063f931eaa994ab56eac46b
// input: apps/web/app/(main)/admin/security/ip-reputation/page.tsx eaaeec4a958eea9bd762d3ff769b08f9aebfbef433a90db45f309d8674763c63
// input: apps/web/app/(main)/admin/security/threat-dashboard/page.tsx 73886e3fa797ef2046d37cb78d4ec10a5d8ed0883298fb0b10d95ea8b49d633a
// input: apps/web/app/(main)/admin/sensitive-word/page.tsx 2058f05b965f690fabcab5d25db012ce497c4cf96d27cb0c666e9f2ede7ccfc5
// input: apps/web/app/(main)/admin/shop/withdrawals/page.tsx c5884779e100834f7cb311a75708b2c8f7e2796c35fa9750f8d9919d412e783f
// input: apps/web/app/(main)/admin/signin-rule/page.tsx 0855fc90501027ba5a01c5dd53552a0a39d801ff52e3d46248584ace0289023c
// input: apps/web/app/(main)/admin/site-map/page.tsx 626e7200ee24005a1dbc8a8833d51f8a074437c5e71dac8aad19ec29080717c7
// input: apps/web/app/(main)/admin/sms-receive/page.tsx bbaa068444323edd705ef97f652d9911abf8f3f44ce6e0fd0dff8231fb6ede54
// input: apps/web/app/(main)/admin/sms/operations/page.tsx 92b943cc8da82fbcba47bb688f4b6f45c5528072bdf879b1f7b795f7d7aedde7
// input: apps/web/app/(main)/admin/sms/page.tsx afcb8271f1914ed47feebde393dbaabb0d26dbf7a34fac1a1c73117dea439772
// input: apps/web/app/(main)/admin/social-insurance/page.tsx cc29d8fec653531e242324ebe5697f05e410b2bfec74018f577776308dec2011
// input: apps/web/app/(main)/admin/statistics/page.tsx 20a1728bb0bb045e885c961f9e6659ed5c8dc3b4fff0f379df602e56c44f6b07
// input: apps/web/app/(main)/admin/system/login-logs/page.tsx 25ef2ecae82aa678996687d637d1c454d4c2f0820f5c4d17d831795672e96ffb
// input: apps/web/app/(main)/admin/system/operation-logs/page.tsx 6e69c0be23f68198dc3ad92bda1446e1b321e77351cf0c2f8693987d2965e450
// input: apps/web/app/(main)/admin/tags/page.tsx 1b8607c5b800a56e8be4f150fcef654f15e976058529486f46263c1439538f8a
// input: apps/web/app/(main)/admin/tax-session/page.tsx 2e4d367adf98b47f264e2ebe2e077e8b2f9472e6218678a58e4b2cf499e2578b
// input: apps/web/app/(main)/admin/tax/page.tsx 88dbccd9d077fcb722ad3f22029184db4fdddaeabfaad98e7a2fccc25816d479
// input: apps/web/app/(main)/admin/theme/assets/page.tsx c3273e5b39a88b4bf93497ae69abe80cf8f4f4c2037a534f55fa469c5d8a7832
// input: apps/web/app/(main)/admin/theme/colors/page.tsx 3fc14546cda4621794bcefa2407738d1e71fa8429b4e4914dbdfe39ac89e2cc5
// input: apps/web/app/(main)/admin/theme/create/page.tsx 0a8a0fd3d5af141404802bac05dd19cab1ca53ee04094578ec9bad9e75182285
// input: apps/web/app/(main)/admin/theme/dark-mode/page.tsx dbaf8946b14f4c085f9d63016270521a1b5ab602d66906110f258dd74f333719
// input: apps/web/app/(main)/admin/theme/edit/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/admin/theme/export/page.tsx dc833763fccc7f66340317df7340a0bfec83043a67857667384b88e9d4e1412d
// input: apps/web/app/(main)/admin/theme/fonts/page.tsx ebc799e68d31a8dfed43d8f65a1fa0edd2a99bb794e934a0d2a5dd437c2b27b3
// input: apps/web/app/(main)/admin/theme/page.tsx c1d673dd8ead290f6a433424e8561c0521ab08ca94b3544f5490505d2b875a1b
// input: apps/web/app/(main)/admin/theme/presets/page.tsx 11a738e373a6405e3b07a18292376fcba67db844b11479de0cb2509d1800f494
// input: apps/web/app/(main)/admin/ticket-reply/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/admin/ticket/page.tsx 90a2a23f0772c804378dd647aa6c412f8f6b6c70d2cb01b1178d7f1583e9ea8b
// input: apps/web/app/(main)/admin/tool/gen/page.tsx bc40677a722a39d20f034e22da98bf888af5a49ef79e8eff997a0e7f3129fccd
// input: apps/web/app/(main)/admin/topup-config/page.tsx 2cc141f8c9ec9c55370d7891c53867b3f60e676d52aac8f1fac594fd6c871c73
// input: apps/web/app/(main)/admin/unauthorized/page.tsx 4534bfa44f79ff8e2bf13b2a2ad26b24f0684283af672059d518f5eb21b3af42
// input: apps/web/app/(main)/admin/user-margin/page.tsx f8ba80c9b546b990f39c7e90d38e03416826aa5292d9ae80c3ccca497d30329f
// input: apps/web/app/(main)/admin/user-stat/page.tsx 4807b7ea44569069bc8c09c0c140e4e09bdabba6bef9ba274ff8541c802126f8
// input: apps/web/app/(main)/admin/users/page.tsx 06dcc229581bcebcbee00b8e8197dad4d47dbb617c1db72d8b42c75c7b393a67
// input: apps/web/app/(main)/admin/video-logs/page.tsx eda2d8ec4cbf265ab0ef410cb8ce5c766d490f14b488be0471f95d84425c73f6
// input: apps/web/app/(main)/admin/vip-enterprise-leads/page.tsx 5159d37552de5e506430d666ac3c78ed9de2dae163665fcd87661edf5143ecf0
// input: apps/web/app/(main)/admin/vip-funnel/page.tsx ab6ee1314eb637fd39a03d5638e6724119485a173f169573f0d07ba6f6f4d8b9
// input: apps/web/app/(main)/admin/visit-tracking/page.tsx 05c43bfc56c0cb7cccc4f47beafe19925db118e68c31ddbf3e2e26446f6c0a28
// input: apps/web/app/(main)/admin/visit-trend/page.tsx f2a4038d7ccfff6d2f492588ccb2e22f38f91a855e4832d85265248ae3596eb0
// input: apps/web/app/(main)/admin/wechat-hub/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/admin/workflows/page.tsx 6ace344b22825f4c8cbe3e23316016d111f0e023e46bb43f5e264b5a4f395f98
// input: apps/web/app/(main)/agent-canvas/page.tsx fa0fee8333bbd6d650a1a7f297700993d52a00930f509f5f40dc00c7b8579889
// input: apps/web/app/(main)/agent-kanban/page.tsx 407708aa64c2e3312a29b075597f5186a32517d3c250659b2a5c20e08839af12
// input: apps/web/app/(main)/agent-plan/page.tsx b9bfb43736fa7955ec0aef8ff68c5bf1122fd3eedbe520f3e5adac1361974473
// input: apps/web/app/(main)/agent-plan/progress/page.tsx 3e832c6e48431887cefa387d9b8e03f97cfcbc47a54ff1c41e14a419e132ca12
// input: apps/web/app/(main)/agent-runtime/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/agent-timeline/page.tsx 9d5558ea95a275e530946439ba55ed66a608e478300059ab9d6d686bc69d32a6
// input: apps/web/app/(main)/agent-workbench/page.tsx adf9abe17c3ae2ed0d6d164358a768843c5fa09d84a5738a37ace0adb129faa7
// input: apps/web/app/(main)/agents/[id]/page.tsx 3be2488bcff14930e68424af1f674b5bf5de1f0550490d948646f47b267f3ef0
// input: apps/web/app/(main)/agents/categories/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/agents/categories/page.tsx e8892354c2a94e51205c6841d654f59c185a201655a080e6a328cefcc839cc85
// input: apps/web/app/(main)/agents/create/page.tsx d0a43b5557a48fbeb58d26258367aac9d24113b87d2404999f951a43ff62677b
// input: apps/web/app/(main)/agents/edit/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/agents/featured/page.tsx 08b9bf8a14c7bbeefa02d7cfab04da1714eb08a21fdbc72c68b42d920d37590d
// input: apps/web/app/(main)/agents/my/page.tsx 123357fdef1b778a64c81c2766eaf3b592a6674d5c3e46a1c61de2cc94792268
// input: apps/web/app/(main)/agents/page.tsx c532acb766e3f73ee259ed0cc79466a02cf65edcda1a435c9b7a08f239c5a0ae
// input: apps/web/app/(main)/agents/stats/page.tsx f675dc2c07cf47d85698073c72702703dc118bcb452bb2af82ab53ba3c053428
// input: apps/web/app/(main)/agreement/[type]/page.tsx b167330246e0fd2998b8edcb706edce7a077fe2ad3c3f343554bc7921ddc8472
// input: apps/web/app/(main)/ai-career/page.tsx 5699bd387caec2d39e6ce13bc246dbefadd26f3f9f62f628f0650fa64bfe7d24
// input: apps/web/app/(main)/ai-generation/page.tsx 6e53fef6e740afd20d88d28a1e0019f9b386da6f0aec42cc42abc3a72a73a760
// input: apps/web/app/(main)/ai-generation/video-tasks/page.tsx 7dda9ce9ffba1cdaca8333ffc31e7e4d8b72b15f9c7c3411efa6dea5eda8f60e
// input: apps/web/app/(main)/ai-skills/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/ai-skills/page.tsx e16fb4919d2eef723e2e0bcaf0445224d47dd8b719c7fc2c6cebe4eacff40db4
// input: apps/web/app/(main)/all/page.tsx 87aab72500d3c331fe9db030f1144bdf1792caf28783646b2fc30fba50f3873a
// input: apps/web/app/(main)/app-permissions/page.tsx 2c545a93b76c0a231440ba9d43ac6df057141d2d5a65d84d24fda2960df77915
// input: apps/web/app/(main)/app-square/authors/[userId]/page.tsx 72b0194f337be5c3c41fa5b40737bcb37273ab190a1deaec154bda3cd81d52e0
// input: apps/web/app/(main)/app-square/page.tsx f63be30243ede23b7773ac55babd2a1af4b002d55dbc6546b9575214c81562f9
// input: apps/web/app/(main)/apps/[appId]/[[...pagePath]]/page.tsx 51e6441077a94791443a15ce0ee99a55d93473eb09ba98b3863723e63709cc68
// input: apps/web/app/(main)/apps/[appId]/data/[collectionKey]/page.tsx 8da8c36e7c203f3f26b22c62ebaa55a0655cc13a84171a63400ded466c3ffc08
// input: apps/web/app/(main)/apps/[appId]/settings/page.tsx 2ea874370d8dfd3dd39488b7c12498176184a924d660e39ff6c2fa8aeb3a18d8
// input: apps/web/app/(main)/apps/page.tsx c0d87df9773b722e6bc6616cd418f79d79b28f50dd66d59d9caad0d67de6f8e7
// input: apps/web/app/(main)/artifacts/page.tsx aea2d26992af171a019ca26e312a558e8640c3977f273b25d091b90f345961ed
// input: apps/web/app/(main)/assets/bank-cards/page.tsx 74c9aaa09a14a5438043ce71064607b27ce7f79d0186d1169262d86ab0ca785f
// input: apps/web/app/(main)/assets/page.tsx d0a8675af6636cf054f0fa9d9880e622ed3ab768aef695da0e086f2ea5d7ecf2
// input: apps/web/app/(main)/assets/recharge/fail/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/assets/recharge/success/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/automations/page.tsx 82e9487e1d8fd7b0446c8f46fa4a30abc46b5d8f42afbc1689eeed88f8d8372b
// input: apps/web/app/(main)/available-channels/page.tsx d0f2f3006c18ddbf8bf97b97786b224e4c3135e7f33d9642a33df88d92c92eae
// input: apps/web/app/(main)/business-card/edit/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/business-card/favorites/page.tsx 5e0ebc4ea78127e7716344328076542922ae1bc3e2eeeb5a34f9656593af7336
// input: apps/web/app/(main)/business-card/page.tsx af9d49cc442454e8905e5eec3c5bcef45867063d02d5a145843a1e6951626fbf
// input: apps/web/app/(main)/business-card/share/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/business-license/page.tsx 07762a31c5107aee9e1c2719431f4c1891fa97fdaca9c1bf09d83e9bc485cae4
// input: apps/web/app/(main)/capability-apps/[id]/page.tsx a9b16b439a0d9227f3391b8c7929f6be4118d06f25a8930be5afaf8b58e5d841
// input: apps/web/app/(main)/capability-market/page.tsx c628db7bc85f88a67ae538bac1a434f51975889c2e7481f31209be8d8642a7f4
// input: apps/web/app/(main)/carte/page.tsx 7294e8e110049417bfe632aa4614b0739dec5679a0a12213771e238015175d0e
// input: apps/web/app/(main)/certificate/[id]/page.tsx 5dcc5b5105320a0545f6b5cee21fa59b7e585f99d35b43760a431322aff0dae0
// input: apps/web/app/(main)/certificate/download/page.tsx 04887ef738c560b1f385d53635c4bc47b383dedb82f32b7ca3e9faf65a291c06
// input: apps/web/app/(main)/certificate/verify/page.tsx 3a76a90b9ea291c222719062f2de98362560918faa89652307bdfd6c153a67be
// input: apps/web/app/(main)/channel-status/page.tsx cd96a600eeba925827c9f73793fb4458e3585216ee01365efaf23e47378b5319
// input: apps/web/app/(main)/chat/favorites/page.tsx 813586e9e448037b9614b0da047b29d38b0a2de17192c725c53f3e69a49f438e
// input: apps/web/app/(main)/chat/history/page.tsx db9f9943996ecc0032444de93bc43cf27082d46b5e5467ea3fd67dfc5aaa3a6f
// input: apps/web/app/(main)/chat/page.tsx 0261263efff76a826432a84158595a7cab1ac807a7e902d0b16e075815e7999d
// input: apps/web/app/(main)/chat/settings/page.tsx 6d5cadd3d06751da105e9a6e3d858242baf3e1c71b2b860b9109f0ab61d498f1
// input: apps/web/app/(main)/chat/share/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/chat/templates/page.tsx b55bd7afb9bc9ef0c45311148ae0760e150c0261d649b013d0c7a6d46138d653
// input: apps/web/app/(main)/chat/workbench/page.tsx 9b48b2e08f11da8c24b76650cd9c26cf77eeeb2f73edaef46416571b950019b1
// input: apps/web/app/(main)/checkin/page.tsx ed45793ecf32c91f67953d4f8b4ec87f5fd69dc82761e353bc6502e7dd29216d
// input: apps/web/app/(main)/cloud-run/page.tsx e6f22a953aae6ac6ad39b9df8b7d24e1d631936757e87e9e2c63808212c108cd
// input: apps/web/app/(main)/comments/page.tsx 9265d4830bd3f75ee5aaa48c37b106358ecf1c068f3373b7a86dc2e2d041a0af
// input: apps/web/app/(main)/commission/plan/page.tsx 91a094177174a3a8d4550f1eb6c9cea609add0ad8e8c2a3791df7608f5430225
// input: apps/web/app/(main)/community/asks/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/community/asks/edit/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/community/asks/edit/page.tsx 626c0ebf0007631fbfccab47d23379fc96c3a64489ff11b849b94b45062ed95a
// input: apps/web/app/(main)/community/asks/page.tsx 762c4332e77433b028b7d2e76080954a92220b3106f15c7571cf9a54bcac2c99
// input: apps/web/app/(main)/community/circles/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/community/circles/page.tsx f3297133e6ab6cae2ee48f8d53615ec3ffdeb7ed0adbf29aba5ecc8e8ebfb724
// input: apps/web/app/(main)/community/circles/post/page.tsx af0b832cae462ca0079f083ef6aedbad9bb8ed0998992a532cd5df61b00f8114
// input: apps/web/app/(main)/community/page.tsx 9e6de61a0d986faf2d1a5622a6236c28d5241cd18358d75399be1519d0b2ec26
// input: apps/web/app/(main)/community/plaza/[id]/page.tsx 4d9de3e34ebb6f28f4534ed89467c390e6c6fefb108f506f6535495b19ac9d79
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
// input: apps/web/app/(main)/computer-use/page.tsx a9a1a4e858236827a6976b8896057f10ea8d1a14c3ee00d7d3e6bf68cf878a0f
// input: apps/web/app/(main)/connectors/page.tsx cab969d20b533dbc37a9c76c95487f92c42790f5ec3a8ac30190a20b5f6076e2
// input: apps/web/app/(main)/contact/page.tsx 42da1e8c2148abc7fabd90813a88bd6603eac068ae15207f095c499ac0ec31a4
// input: apps/web/app/(main)/context/compression/page.tsx 12d6617fac9bc25097854a68c6721e4352488940c67237f6a95355a350f220da
// input: apps/web/app/(main)/context/mentions/page.tsx 8a7484a69a100ef6181e7f11659210607355f7105c27a01f0ecbaa68a091bf41
// input: apps/web/app/(main)/context/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/context/visualization/page.tsx 7704bf63407b785c867dbc5e43539fdeaf55e3e101a279d4e20d6a40693fddf7
// input: apps/web/app/(main)/dashboard/page.tsx 3473e999c0eb3d337d742daf22f07a6db13cda3c01b9b9a9c377791dfab99e30
// input: apps/web/app/(main)/deep-research/page.tsx 061e6f0298e996822b40e4d0e908ce634b25dd710c7b7db7325d8e2bb739dfc6
// input: apps/web/app/(main)/design/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/developer/api-docs/page.tsx 80c840f2f3fadc84f015f543a2ce6a9d53081714282164855139bd7091e56817
// input: apps/web/app/(main)/developer/billing/page.tsx fb7b945b10d9bca65c158e91375e6061f82f2f9b9c6097be7efbd93d1f22a973
// input: apps/web/app/(main)/developer/capabilities/page.tsx 8f2d5bdc44630d9aa212c59f9674d090243e062dfd77144693c591fd73190221
// input: apps/web/app/(main)/developer/conversations/page.tsx 70c6916a1b1002b63801ff84d9a4331c3f46f62d0c6a3188e90f5c378fd0c218
// input: apps/web/app/(main)/developer/enterprise/page.tsx 11ed484f30352bfbcf8fa91580f417939ed8a943a0920a99dbe1a12bf7a65eb6
// input: apps/web/app/(main)/developer/error-codes/page.tsx a4e59d122938468daec2e14fa3a763313c0d51fe0262c28b01189e394fcc9c93
// input: apps/web/app/(main)/developer/ide/page.tsx 42c29f8d9fd8d46fec00270e1d6fbc4a7b7d6343c38b32df070b640bcb9fbe1a
// input: apps/web/app/(main)/developer/limits/page.tsx f08827a83a3e8291fea6f2b40ea70454c68b060f99203a31375fa2e6ee824f25
// input: apps/web/app/(main)/developer/logs/page.tsx 076499a9c960ac3891989cba05bf7fd6aa109e48425ffa3646e48c975a347c42
// input: apps/web/app/(main)/developer/notifications/page.tsx f3482ada12e85789edff59491e95ed76f1ad681f69cc10d01350fc306077e47f
// input: apps/web/app/(main)/developer/page.tsx 5847ca145f7f754ff03f4ebcfe0c03c9d6817d413784a34b89cbcb642295496e
// input: apps/web/app/(main)/developer/relay/benefits/page.tsx a3b7c42968f2ebe785889fa88c4f1e28a03b2dfcfee41315739870a95ae47222
// input: apps/web/app/(main)/developer/relay/keys/page.tsx 8b5d3ebcd55dbea9680869d44f776a62e14422f4f016bc17cda415f33a725f6b
// input: apps/web/app/(main)/developer/relay/page.tsx 7d3ea69e4e685a6462bbc97a24b7260defef769bae831ad39db226a874839b22
// input: apps/web/app/(main)/developer/relay/usage/page.tsx a3feba28b60c1e5f80ea4b6e58d752bb74a47eb06046967e10caee50d38b00dd
// input: apps/web/app/(main)/developer/sandbox/page.tsx 868fc6e7126974cea8f2c54950ba24cce7a4b37afcfe32afbda9d57d22af2357
// input: apps/web/app/(main)/developer/settings/page.tsx 3fd604a67c8d6d0ba780b54941957d8a2d191c7c01071d238efd71118ced2d7a
// input: apps/web/app/(main)/developer/team/page.tsx 8e60a7899aa839d7c48ad5f11b7584991defc29b09a9b5c6ab7ef18b740cbeb8
// input: apps/web/app/(main)/developer/versions/page.tsx 503ba3b5c4990ba04ff9dba879fb935bb1f3191358a35f6204c9ccc7035f1429
// input: apps/web/app/(main)/developer/webhooks/page.tsx 50d462544136b87b7ecbb84b73b3da060fbbb80ee291ebf81952409c6db4789d
// input: apps/web/app/(main)/developers/page.tsx 910d713d01c9003a601923727cbb3524fe7f344276d7b4f61615d4f921873cca
// input: apps/web/app/(main)/distribution/commission/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/distribution/company/page.tsx 5f3136c45efb69d05fa7761461d6d99d388953cda56c0e1e32195d7ca9927238
// input: apps/web/app/(main)/distribution/orders/page.tsx be051235d406541a8fda023b80e52d1090955475ea9ec60f24906d3040804eaa
// input: apps/web/app/(main)/distribution/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/distribution/referrer/page.tsx fc0e3c7e5c635ede6aad04cd11731949f84e1e617e0da8b5c8efe6badc19b181
// input: apps/web/app/(main)/distribution/team/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/distribution/team/page.tsx 261fbeeb15e2a8b18d20bf6a26688f03d0b5cb000881d1066a9ebff36321c997
// input: apps/web/app/(main)/docs/[slug]/page.tsx d9e39fe33ef0fb967b1a6d248330be44f86ef1f4383ea8eeff3e6596d4f58284
// input: apps/web/app/(main)/docs/agent/page.tsx 2c708a2df82532ba66e448b711b3992c7757d1143af69a160e8c27d8fb740d60
// input: apps/web/app/(main)/docs/api/page.tsx 27786f0495bf16fa72330eea275ccea2d0035edebc0bbe58713bb8e4158a6416
// input: apps/web/app/(main)/docs/manual/account/page.tsx 93f96cc136663315dc0df2910c51fceb6c91865f6b9e68a6a51cfcc7370e6694
// input: apps/web/app/(main)/docs/manual/agent/page.tsx 0b6f8ac3f3d4bfdae3783f25ce09a8acedcfb6f03b75036bb329c6610479e5b2
// input: apps/web/app/(main)/docs/manual/ai-chat/page.tsx 43eb360bce1484c8430e9424992da93c589e3a07fdbad520497d42babcb6f618
// input: apps/web/app/(main)/docs/manual/billing/page.tsx b66f73d447851a7e208bfcdaa62a4a9c36a4483eea1176c8e195bfe6860b6e6a
// input: apps/web/app/(main)/docs/manual/developer-access/page.tsx 9e6f51c3e2d43696a3f96c8656a0f21d40ad7fbbbad0d3774921d1a15b83ad43
// input: apps/web/app/(main)/docs/manual/faq/page.tsx 966e5e697624f59f39470cc08198a7e48ea906591cd273b3c3428c4d65dc956f
// input: apps/web/app/(main)/docs/manual/getting-started/page.tsx 3a929853442b78a2146b4afdcac7f407d651c17981b3245691b83cf9f57a14ab
// input: apps/web/app/(main)/docs/manual/knowledge-base/page.tsx c1c486035bcf3cfbd69caee6194c1c1138161a39f6f2dd344474df33118c3411
// input: apps/web/app/(main)/docs/manual/page.tsx 235931ad145d9e06b0a18db373f107553e2732ef2069d7590ce47705f392dd2c
// input: apps/web/app/(main)/docs/mcp/page.tsx d582eb2bab5e388440cf0c5696a3e25bb52328f32520e10682635101e20e7ea2
// input: apps/web/app/(main)/docs/models/page.tsx 16032e50e562442bc09fc59b8bd425d98c88fe8b7a6c18d7f678c61a023a2493
// input: apps/web/app/(main)/docs/page.tsx f8bdf3fc6d0d92d227b3f5d75fea55331514f6ec4b6b686977d22236c35b8156
// input: apps/web/app/(main)/docs/quickstart/page.tsx 63ce4f45f933ac6e6233d6070a2c25e4dae4ecefd4856cda1a1e625db42e4534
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
// input: apps/web/app/(main)/edu-ai/aigc-tools/page.tsx f54ae33743adeede23d40d267ca6b72df07f956de6e8c485ac2cff0ce4b39464
// input: apps/web/app/(main)/edu-ai/certification/page.tsx 6271b207b3cc413f50ef426b08b46a384b5f5710dfa14c0d3d063a148a7386d5
// input: apps/web/app/(main)/edu-ai/courses/page.tsx fbff55eb90593cfb752f52092654793fab92622ac9bfb8a34513ac45c67e232d
// input: apps/web/app/(main)/edu-ai/map/page.tsx 15480eae75ddb293a8370993b1f248c13b2294341441fe77918138a80e248408
// input: apps/web/app/(main)/edu-ai/marking/page.tsx 388a7821b7b76b67bc736fe4c4aecc239ec7a1f6299f2109386a6b85280cb1f9
// input: apps/web/app/(main)/edu-ai/outbound/page.tsx 205826ff80fe18081cd87af9371b7229649a088252178f9040e113809a5ca174
// input: apps/web/app/(main)/edu-ai/policy/page.tsx 24e8e4d6a500a1719e9de47e4aaae82a078234cd5ed4c36ca2b87bb571c07578
// input: apps/web/app/(main)/edu-ai/tbox/page.tsx 37a2cdac262eb55dbcffdb05a950422e3b402e32705429d7beaa37e5965dbac3
// input: apps/web/app/(main)/edu-ai/video-compose/page.tsx beafed53380455a09b6f235aaf4f4a48b31f7403703d4915b1ecb1860f188c7d
// input: apps/web/app/(main)/edu-ai/voice/page.tsx 91c5c037bc5e50920017ac5c6d78efbf5d2f5d6bfb1a9f9a3012c2bb86f1e64a
// input: apps/web/app/(main)/edu/attendance/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/courses/[id]/learn/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/edu/edu-management/attendance/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/enrollment/page.tsx 8567c9ef210e6dd75c4c723ab571d57e136b91fc505c15045e2661ef3b0c69c3
// input: apps/web/app/(main)/edu/edu-management/finance/page.tsx 5c2a41534d56552e0ee26bb615a5485432ca95fb030ddb28987abe14a2fb2452
// input: apps/web/app/(main)/edu/edu-management/grades/page.tsx 61105889a152f9face06910aeb61dbbf8c75273b805d0be0d8b2284860509d7b
// input: apps/web/app/(main)/edu/edu-management/grades/trend/[studentId]/page.tsx c3ee9b429ddb39705c8758d8fa9055f544d881ffb04ceb18cb7e6ccc6389f227
// input: apps/web/app/(main)/edu/edu-management/history/page.tsx 0615ad92f5fa626e7adc275e8cf18e2df4e17609f5158fd1967a3b91a656b29b
// input: apps/web/app/(main)/edu/edu-management/homework/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/meal/page.tsx f83de6a725115b240f8507d8b3d378e8ddec3aaadcdfd3ff9fba02eea9d1660c
// input: apps/web/app/(main)/edu/edu-management/procurement/page.tsx 41e741db565702650780fbfbba34ee1b4e22e5fbe5cb12ad2971bb62137df4df
// input: apps/web/app/(main)/edu/edu-management/schedule/page.tsx 9c0b61ab6bccbd4502ab0f5d93d7273862b976015ae657274e923eb971a1b4b3
// input: apps/web/app/(main)/edu/edu-management/scheduling/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/study-plan/page.tsx a694a3bcf917afe21dab9bf015fcc45374464695a31d9812080d144a00503899
// input: apps/web/app/(main)/edu/parent/bind/page.tsx 14f2d59064cbc14fae231ec769dd0ca68666bebbc2945d044fb728b97be67d04
// input: apps/web/app/(main)/edu/parent/page.tsx 050eebc87d370ee3d123cb2fd70a89fe179872c82e8c19dc5f5991daf4ff8020
// input: apps/web/app/(main)/edu/progress/page.tsx d34acd6f19f3f58b0d3e49fcbdc4f978608a111dea802f121cf327a810380e83
// input: apps/web/app/(main)/edu/qa/page.tsx 0e688848bfced3f225f2941119aa71f56a02288c69df85cc091a47c740fbb0e2
// input: apps/web/app/(main)/edu/schedule/page.tsx cd73bb1ead0d5ae6ddadecdb00995aae82384bd1a5a29daaefb17b96ac60778b
// input: apps/web/app/(main)/edu/shop/page.tsx 49fec77040d3024a7b6aa99ff0b017b7c1caa2b102ac5a4afd80943a465d9e15
// input: apps/web/app/(main)/en/use-cases/ai-design/page.tsx 479c219ac9a94a8f019faea5c33f60ffc965c31e140a50c41cfeb8a1e16b36c3
// input: apps/web/app/(main)/en/use-cases/ai-edu/page.tsx f79bb9aa50d4349caf303f9db522d2f8178ee08a723cbccdf33c7c9e32dfca08
// input: apps/web/app/(main)/en/use-cases/ai-marketing/page.tsx 3926176053beda3e88d658827f53be56834cc91d2d60fede26a840e4f5e78675
// input: apps/web/app/(main)/en/use-cases/ai-research/page.tsx 6edee2b606a5aa827641450947bff8add8ec6a600fc1637ad5a4e6285b0ec210
// input: apps/web/app/(main)/en/use-cases/ai-translation/page.tsx b0cd0bc42dd25f2f61405522ad1ba19c60362ecf67ae7ac30e3624e15e220c6c
// input: apps/web/app/(main)/enterprise/inquiry/page.tsx ef93e43aaa2f0690b23ff61610ffad21a45dd78e364fdc609f51c67c15f91dfd
// input: apps/web/app/(main)/enterprise/page.tsx 762e591ed44e934af31884795da51764bdc56f32ede16ecdeecda1d3a654bcaa
// input: apps/web/app/(main)/exam/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/exam/[id]/result/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/exam/page.tsx ffdc3bf7b069a171d8fbfaea4e9ec4c97eea1d949db52d742503aa40d73dca14
// input: apps/web/app/(main)/exam/wrong-questions/page.tsx 79f96b555781ad024b1fe0c5988678022de880c2062aafa59446844d630d9bba
// input: apps/web/app/(main)/faq/page.tsx d0c798c5b14112f5bbc7a74924dcfca645f05b846cba912b1172a0cfdb5b3708
// input: apps/web/app/(main)/favorites/page.tsx 15ffd1ef497f1969216f4717faaf1f8a601053e3c76ef6d58d6de3346f9e1d14
// input: apps/web/app/(main)/feature-center/agents/page.tsx 2bc49de15b41a0f4dbcf64aa0a7985df1fdd261b17481486a1053fa928c93fa0
// input: apps/web/app/(main)/feature-center/apis/page.tsx 24981d0c39572a31a930fea01a8efa5d256affc290e175c7e8de37b7bb83f207
// input: apps/web/app/(main)/feature-center/documents/page.tsx 55fd2616a9a4cf9b508604f62808c518478fd7f2342471b05d5e6b6fb0848e1f
// input: apps/web/app/(main)/feature-center/models/page.tsx 6420d408a7d08c9d3161aee8e620244920bcef6541bb87e1e66127988548e4eb
// input: apps/web/app/(main)/feature-center/page.tsx bd75c2fbfbf8550618be341c09c908ff02f22ac68102527fb912d60fff739337
// input: apps/web/app/(main)/feature-center/sdks/page.tsx 80a7e31acf24e438d7b2e647e9a0cec96e46cafc47b48e894e95d403cec87f43
// input: apps/web/app/(main)/feedback/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/feedback/page.tsx b01a470643c140dc3e92aaa5ddc182d9728ac80cd9f841c58c8ef63e3eda6083
// input: apps/web/app/(main)/figma-import/page.tsx c6acc99593987f512b8a53293a05d5f9ac68d6b3d9a3108b0d108da2ce651548
// input: apps/web/app/(main)/finance-accounting/page.tsx 2c81ab2ef21e4dc0c4b49b0cd665c1d843a58a1dcd59638cc4b2b4d4f90c1c22
// input: apps/web/app/(main)/finance-ai/page.tsx fcfa44a8463296996049a481cf448eb46dea92a0c44124e3729b89701175dbb0
// input: apps/web/app/(main)/following/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/forge/page.tsx cabab74b327f6084a916359c85a57753892ca7cc43888ceb5d91e03872508c85
// input: apps/web/app/(main)/free-ai/page.tsx de2907f2cfaad64da303f1ecca412a2f86dfd7a5674192004a0c26490cc13ffa
// input: apps/web/app/(main)/fund-data/page.tsx 818263273fdf4cee2a3f84b6c612f5f5f41f883719a796e019bf3cb756558369
// input: apps/web/app/(main)/groups/page.tsx 7ebc5af36e19ade15fec68b771a9970d6579b2d40d51df047fa685292e64aa93
// input: apps/web/app/(main)/help/[slug]/page.tsx fa5f982a8331bf4ff999765de149ae077e3465a28474d546c208e0c6a6f2f6db
// input: apps/web/app/(main)/help/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/hooks/page.tsx 7dec5e5a942f0f578e872e65a0221ad9c22343abc54e64744c2fcba47168961e
// input: apps/web/app/(main)/hospital/page.tsx 53a4b5ac34886104ca30d618d916a54aea64a7cb2de7bf5226e654c0dfbccb3b
// input: apps/web/app/(main)/hr/my-attendance/page.tsx 3c0ca2578e1f01bf7347eca9da1867bfc24032d1e41ebec42e81d3a2a3c9223f
// input: apps/web/app/(main)/hr/my-expense/page.tsx c6f0b2acedc04a788d57fe4cc6332d22062c644a9637f83e36bc89f34723a508
// input: apps/web/app/(main)/hr/my-leave/page.tsx 1f9516f89bbb416710724749b4e98d3aa1b5c7b0a1569438f20fefb320bf167e
// input: apps/web/app/(main)/hr/my-payroll/page.tsx efbfde1e707a5eb1816a9a35e66045f68fd39de07250ada7ccc2f8a02220f78b
// input: apps/web/app/(main)/hr/my-perf/page.tsx 3dd8808bf44da00c7332a8a074fa455d2e2538278b95a2fc939b457622338fcb
// input: apps/web/app/(main)/hr/my-training/page.tsx 646af04fba6f231e6d6e2a9f6b9b393226b6d20bd210acbc30b8f24c781789c5
// input: apps/web/app/(main)/image-gen/favorites/page.tsx ee4a994cf9af487cffd6dc2d14dc650950b647842d6820752a5d2827662d69d6
// input: apps/web/app/(main)/image-gen/gallery/page.tsx 57659c240c988a28fef99629d03179d5c62f71706dea6600d9d595fbb85e5d96
// input: apps/web/app/(main)/image-gen/history/page.tsx 710b321f16565e5ec17b0a954ca8e72911922a1738fbec01c930c18aea1e39f6
// input: apps/web/app/(main)/image-gen/page.tsx 50871b96c27c2c0085eb8257a8e14d4100c64db04572d4b79a2087db8317e50b
// input: apps/web/app/(main)/image-gen/templates/page.tsx 60a106a9c8b8cea534901c46f0d970c7eb90416a70043ed5d05ef15ce6814dea
// input: apps/web/app/(main)/invitations/page.tsx 5dd3c3d5c97d1cc8d76f5a1a1224d01a41a845db5bd35781098c2aef8184a337
// input: apps/web/app/(main)/ja/use-cases/ai-design/page.tsx 82d1a13b8e68ebaa48f04a4efd1108cdde7c90d3c89d778434859291302f838f
// input: apps/web/app/(main)/ja/use-cases/ai-edu/page.tsx 8dc6035fccc366de65cccbffa81ca96cacc8f8207e1d9db6c005951c0620d291
// input: apps/web/app/(main)/ja/use-cases/ai-marketing/page.tsx b073c6972fd6ddd890ac8e2a1ef356d0547e91b5827e728170707669a3f57595
// input: apps/web/app/(main)/ja/use-cases/ai-research/page.tsx 8e90da9a001e8c2f21c4a96337431e48e050704769bc3ff92fb9ecd8c6045203
// input: apps/web/app/(main)/ja/use-cases/ai-translation/page.tsx 58c8f56053ce74d2ed6aba255a6840c4890b17f21add0495b64dbfe21cdd356c
// input: apps/web/app/(main)/knowledge-base/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/knowledge-base/edit/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/knowledge-base/edit/page.tsx f88ede4d2a47b74b8dbbf5fd967db3608db93c46cbc62282030a4d0cba665ad4
// input: apps/web/app/(main)/knowledge-base/page.tsx 2efe5d90cac0ed09500c13d351c083133cca68f1d48ddf0817c48975269267eb
// input: apps/web/app/(main)/knowledge-base/search/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/knowledge-cards/page.tsx 7d1c7dd42f01345b3f8c70b9986f93d0df7d70dff3689cfd57464c12eb23357d
// input: apps/web/app/(main)/knowledge-graph/page.tsx abc1f703ba70094a688ef814c6019c737c308a3368607c3f79c4d76f165cfe57
// input: apps/web/app/(main)/knowledge-planet/page.tsx b08088255da8d59c8302d257d3368f14248c8557049d0fafd9b12bb2f2581539
// input: apps/web/app/(main)/knowledge-rag/[id]/chunks/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/knowledge-rag/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/knowledge-rag/manage/page.tsx 15638f71de8505014985c3a23f1d37de0b2cba56744f734065992d458fb5c9c4
// input: apps/web/app/(main)/knowledge-rag/page.tsx 66161dd2f026d3554964046949aeed28e1bdf769b722a02fd76ea1babf6ffa5e
// input: apps/web/app/(main)/ko/use-cases/ai-design/page.tsx 9caf638449e7de955e24c9e4d930e6c79c7b9ec9c6e72d088ee8e4b3e39de1ae
// input: apps/web/app/(main)/ko/use-cases/ai-edu/page.tsx 9a877fc334c035f86325a93b6734ea7971631f33582f21698b115f4757fd7b35
// input: apps/web/app/(main)/ko/use-cases/ai-marketing/page.tsx fe59f51a27c5bd96d75250f814285626646ba57f4ec267e8ef88ddad534e57f9
// input: apps/web/app/(main)/ko/use-cases/ai-research/page.tsx b185e2d650fa01745ce1660665c1c51e48b344f7a45b04146e989abdaf71c8ec
// input: apps/web/app/(main)/ko/use-cases/ai-translation/page.tsx 0f5745894a2d0bad2d21d813a999146f0c9791e36a0a63361e5198fc0e1401ca
// input: apps/web/app/(main)/learn/[id]/homework/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/learn/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/learn/[id]/rate/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/learn/buyconfirm/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/learn/page.tsx 9b3674f7e254a16273851f363a6011ef7c0c35fb8290ed9f667519ef88eceb31
// input: apps/web/app/(main)/learn/payment/confirm/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/learn/review/page.tsx 2228ae2175d571a275eabc96354a261e71ef48a435b800fb9a8a2de86493c753
// input: apps/web/app/(main)/learn/topic/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/learn/topic/page.tsx 6d4addbf1678a281360ad7812dbfbe5e7e2601418883b66b859482d94b3b5c25
// input: apps/web/app/(main)/lecturers/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/lecturers/page.tsx b55e310cb75668593136fe2776f498e8455700227210d9a3fce3122e790fac2f
// input: apps/web/app/(main)/legal/service-specific-terms/page.tsx 32c70ee8c0eb93916118c1cb67050a766c32f0ae86b703afb2ebaf2a5c51e187
// input: apps/web/app/(main)/legal/supported-regions/page.tsx 69e4af9dda1fb56fa42e007caac458a15fd3d5390560f332b12377cb4769303d
// input: apps/web/app/(main)/legal/terms/page.tsx b4536b1cdb949410cdbb8601c615bb979693f50b7c6eb60b275001dadc35cc3a
// input: apps/web/app/(main)/legal/usage-policy/page.tsx 5ee054547344e87d802681d3e6703ae483712e0bc179e734d7383e66aa13f6b4
// input: apps/web/app/(main)/letters/page.tsx cfa4f0e3b12d6f1364980117c3ae526135ac0569d0ff8cd880d3f1b54caa000a
// input: apps/web/app/(main)/live/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/live/[id]/play/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/live/host/page.tsx deae7a4f399f722f5a2c1e0ae18dc937cd25e50c5c0b6fc1248b2c8a35e1bff9
// input: apps/web/app/(main)/live/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/master/approvals/page.tsx 2d89a8fd2a3dcdb708b6f1e99e132b7d6071ffa3da30f64ccc2ec7925046163a
// input: apps/web/app/(main)/master/page.tsx 299ae5cd351f4ced58acbbc1d3e8c8ff562180b0b8256e0419885d07ad327513
// input: apps/web/app/(main)/mcp-projects/page.tsx f2cd5f3239e75cdcec30d82b071bf974981d2b8044506c567ceee8e4ee36196b
// input: apps/web/app/(main)/mcp-store/page.tsx 887938dd46339439d3084fb15846b7175681d22b5615bc3767a2c6c211562ae4
// input: apps/web/app/(main)/media-tasks/page.tsx e4f0932ffc886ec24972d931b5fb9990e31ad03a2acf62db4d9de073cdf46a9b
// input: apps/web/app/(main)/member/addresses/page.tsx f2615c86c3099f029ef4a6aaca9b309d4027a05fa7db0e7e7d22f2cb5b411fcd
// input: apps/web/app/(main)/member/coupons/page.tsx f7604cc116c6caecd79309432569784f18f7ff3f0d2c2d4e1d59edd8f1d9df7f
// input: apps/web/app/(main)/member/dashboard/page.tsx f9dff07befc6f76906e5ac8a95b8ae1865324936ceb45d24686b7664605fd642
// input: apps/web/app/(main)/member/exam/record/page.tsx 4716a41652f850b8e2869ae6a8a1e6ef52aec12fdb4f8dd238915605766874e7
// input: apps/web/app/(main)/member/exam/sign-up/page.tsx 66e5b0de61136fd433bee382cb7e1bb78c7e58becf138ca5275732567e615701
// input: apps/web/app/(main)/member/history/page.tsx 57da73ba8bc7c18b45c725e15b1cd7283125f8c0af580706a97a795854f5ade5
// input: apps/web/app/(main)/members/page.tsx b7dd43ecbce9f752cf1227a753a6763dbc61827cb3b02129fb371557478b2c8a
// input: apps/web/app/(main)/memory/[id]/page.tsx 3be2488bcff14930e68424af1f674b5bf5de1f0550490d948646f47b267f3ef0
// input: apps/web/app/(main)/memory/new/page.tsx 6dad5093855c728f8bf8504d2fb6f95df2826beeaa9bc543446c1f54a2485949
// input: apps/web/app/(main)/memory/page.tsx e76e5d4e2b8a6bdbe996e912eb4e68a96b95ab17bc9f429cfbe895a0d1ddef04
// input: apps/web/app/(main)/memory/scope/[scope]/page.tsx ddfb4ffafaecd4f90b93991038486ebc6530f41162d926752f1737ec639943fd
// input: apps/web/app/(main)/mobile-dashboard/page.tsx f842ccb24512e07fcec014c94c08af18d0eeb34b699579956b0202688479c55d
// input: apps/web/app/(main)/models-pricing/page.tsx 7bfedb93e3f97f73026fb23da0e4eac53fed9c6d1065c1bf2c70c5adcd7101d4
// input: apps/web/app/(main)/models/channels/page.tsx d6a8877ae37a25cb050d52c6d9d9a0dab5edb3d02d8ebcb03792b3e17fc45e3c
// input: apps/web/app/(main)/models/contact/page.tsx a9de0ff3d0758f63abbaafdb2dc69b8dc8215567c375b35ed4f0447e22933e60
// input: apps/web/app/(main)/models/eval/page.tsx e71a45f8542d1bea6a61a73f52abb4796cf787a6fb91f13c16d37c211f76e9b9
// input: apps/web/app/(main)/models/openclaw/page.tsx 407e8022ea8451aa5b655571bc103b72c2d54ab1eb238e4be9e1cad20e24ce96
// input: apps/web/app/(main)/models/page.tsx e6362de5fc914ccc45c57ab54e5160e26e85a9b6a704658e62ed62a9250461df
// input: apps/web/app/(main)/models/prompts/page.tsx ed440e62dea9df118b10d9dd033d09b041f4128212f6421077cde6e264e504d3
// input: apps/web/app/(main)/models/trajectory/page.tsx 6c6d03edab443fc3f2e9ce18378fcfffd97860a0ca95e185c8e099665edf1b70
// input: apps/web/app/(main)/models/usage/page.tsx aa7d9f2151c4cf1eeb1f5f6f6742f95c93987ddc79aa4c2baea3de10f9b9ffbb
// input: apps/web/app/(main)/news/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/news/ai-news/page.tsx f35c986f59a5bd9949f0feda2c2a84206ee85fa08b7ff5d4aa965e64c1b21efe
// input: apps/web/app/(main)/news/ai-world/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/news/ai-world/create/page.tsx 3fceb25854b410753b70aa2cbb0bf6ceee97f7d176e7a26a9aad3329b560e6c0
// input: apps/web/app/(main)/news/ai-world/edit/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/news/ai-world/favorites/page.tsx 8500e5d702aee5b8875f246bb5462bfc2ea979896f238b1bdc5a384a0800d027
// input: apps/web/app/(main)/news/ai-world/page.tsx 5306c073a75b1bd80733136ec6f3eebfd077aa8597582f2b39ef96237637d17a
// input: apps/web/app/(main)/news/ai-world/share/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/news/announcements/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/news/announcements/page.tsx 4dbe5c5b3401f4cdc706e21016403862206c474a6326b79cbb627b449722787c
// input: apps/web/app/(main)/news/articles/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/news/articles/edit/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/news/articles/hot/page.tsx 4d1f7857c59d1867cb43ffe872cc872d5cc49fbd17642fc8ccda1221a8da9d6c
// input: apps/web/app/(main)/news/articles/page.tsx 9f5ab92a16f9ef18864668995f548dd8e2e119f3b54e471de56e090b54c009ff
// input: apps/web/app/(main)/news/blog/[slug]/page.tsx 007b5b726409b647f54565336c04a83314dfa875417ba3e6af5db27622ce60d7
// input: apps/web/app/(main)/news/blog/page.tsx f098ce54f77496364487e856e243acaa37da2537a31227b59b7845cfe9761b7e
// input: apps/web/app/(main)/news/category/[id]/page.tsx 79bb921059e5aeef732da0239e656771569e0ac829d17aedd508aa788e5e26e9
// input: apps/web/app/(main)/news/page.tsx 8153f51201a95c8cb35b6a51adba4d6a58e1f2fa3659e1ccdb0a755ad8c01855
// input: apps/web/app/(main)/newsletter/page.tsx cdba2b84b0d8d5fb0819ab75d90ff7f6483e66c9e333899f77dea5a129224d67
// input: apps/web/app/(main)/notifications/page.tsx 96e27342b3cfeff16c9e382b052d0a7bb4168b0146ab263db3dc16b6d385329b
// input: apps/web/app/(main)/oauth/authorize/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/oauth/my-authorized/page.tsx 72bd93e7820153921a29b016fadaf89e4af782de0adbdf4e5bf349bcd21b7f81
// input: apps/web/app/(main)/oauth/platform/page.tsx 77ac7b896b820fe09ce4e79ebda378d1058e4f03ac900671d70baa501769c4f6
// input: apps/web/app/(main)/onboarding/page.tsx e08b37819397cbcfc2e8513ddacca3ed72886ea9124bae18adb42d1f4a8ae932
// input: apps/web/app/(main)/openclaw/page.tsx 2c7b20e43f64209e364976a0a3428e5f9a620d444c1fc2c56022c416fcb2b701
// input: apps/web/app/(main)/orchestration/page.tsx 4278c9f1c2bae1543879c550583cee1140796c19805a1e73ea24ee93d58a0cd7
// input: apps/web/app/(main)/orders/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/orders/page.tsx 0dd850fcfdbbfa29509ffa4c9fe6413ec706d29be748806ee25dea1ae450c048
// input: apps/web/app/(main)/p/[artifactId]/page.tsx 021b94ee2d5632e61ce741feca948adad2f18ddad92122486943e1200b128471
// input: apps/web/app/(main)/personas/page.tsx 7e52b917696e41aff9a1cd9b055ca40a0b45074acf7dc5aaac1483699b61d01f
// input: apps/web/app/(main)/plan/[id]/page.tsx 3be2488bcff14930e68424af1f674b5bf5de1f0550490d948646f47b267f3ef0
// input: apps/web/app/(main)/plan/new/page.tsx 92d2682b4633ed92222e769af44df75a271aba4254d67a0b6abc1bb5e85b5bd2
// input: apps/web/app/(main)/plan/page.tsx 624c10daff36ff271983e66392d906d68aca33d7450511df44aeffb05e113a15
// input: apps/web/app/(main)/playground/page.tsx 8d6d70f445a38e2e17b780a63a6cc354a3aed719a3222ee744a6c1c92f40dc4d
// input: apps/web/app/(main)/plugins/page.tsx 70db38777460fd38bb09b81fb8c84060a6ff146c050cc4c30ab05c7048f2f264
// input: apps/web/app/(main)/pricing/page.tsx 5e5dea890556bdabeda37bcb60beac95f87c99dd370b9e4cadf1be636f7d6755
// input: apps/web/app/(main)/products/page.tsx c2d683f44fe1bdd7ee3fefc13ffb2fc845fa65d3a6df6c647c478fd6dfbf522e
// input: apps/web/app/(main)/publish/account-pool/page.tsx 513a0d500455a0ef21db9f84a721ae8985a76ee8b8ef721c7e4af6bde335c40d
// input: apps/web/app/(main)/publish/accounts/page.tsx c7f761494f73e4e82f91c7d37fec97673fc3b7741c9c81f64f5539e34341f14a
// input: apps/web/app/(main)/publish/ai-draft/page.tsx 3573a4f546405c6c855b28c7b8f673c82e0092bc46df3556941924be5201c794
// input: apps/web/app/(main)/publish/analytics/page.tsx e78d885d16afc029c03d7c5e81dcbacef33616707643f8bee542cda46afe12cc
// input: apps/web/app/(main)/publish/calendar/page.tsx 5cfc9b1d709e36035b6b4a6e251e9a2da34ea71f370e69cd1020c9ea545e889d
// input: apps/web/app/(main)/publish/history/page.tsx c00b70c5151e82b87353c9684cff4496c0057f79ffec5892a7599ea418bb0298
// input: apps/web/app/(main)/publish/monitor/page.tsx f2a6060f680a0666da405af81adca5bd09dd2b67c6e67939540cbad9dd96baeb
// input: apps/web/app/(main)/publish/new/page.tsx f98634c0bc4f8d09459702e15a0cde446845060eb11aed6e853bc6c66fde7d8f
// input: apps/web/app/(main)/publish/workspace/page.tsx e5bbac4358631ecdd6112abb0623db0f75d753b11fb900b3c0bdfd91cd679021
// input: apps/web/app/(main)/purchase/page.tsx 9b9037ab03cbfdad16c70fbc52f51f7030a69d6b495c8eeb7b35eb5fe0765d5d
// input: apps/web/app/(main)/ranking/page.tsx 77b53cdffbef58354529b2b5ed643c3e61cdb7099621ff227134d7e5415d6992
// input: apps/web/app/(main)/rea-capabilities/page.tsx bcccab841aa97e23a1413f80004857e85108394f8f7eb890b36a8f2596b8c0e5
// input: apps/web/app/(main)/recruitment/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/recruitment/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/refund/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/refund/page.tsx 14e595fe80b4680688d02041024db9180bb6f6215af8e47b962d243073515c9f
// input: apps/web/app/(main)/registry/page.tsx e8049c8dcd7cd5136268f7b267ed8d416964f7a6d0200486451a5b85d2ba250d
// input: apps/web/app/(main)/remote-terminal/page.tsx ee8094697ac3ce3cad15d3eb5341396b30ad5ac71bd7b1018d016894307666c3
// input: apps/web/app/(main)/remote/page.tsx 1e99ff5d2d0e4db3ea7ee6c6167ce16fadc48760b67e8bb96a16eea156823e04
// input: apps/web/app/(main)/repo-wiki/page.tsx af8562b5bb8630b571feac88b45e73700454fb33d841cad498b66974fe01b0a1
// input: apps/web/app/(main)/resources/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/resources/affiliates/page.tsx 328a1d143d0a5cfb197748ca15940ceac786a31ad6d511f0bac8caf1ba7cfd3e
// input: apps/web/app/(main)/resources/edit/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/resources/page.tsx dc40a5059e3a196ab21d595bb6cde47f455c7cdc76777987059b549844a48985
// input: apps/web/app/(main)/rules/page.tsx e8e317da7b0d071e47801e93643768ce86ada82117db965915294c3ce60bee41
// input: apps/web/app/(main)/s/[code]/[[...pagePath]]/page.tsx f2faa58dee17e642711bc6a249c8d6e7e8f6b5bd497ed8798a2b6cf71e39c0e7
// input: apps/web/app/(main)/sag2/page.tsx 47443f3ded2516cda882b645c5a21d657279a29f029ee8a4fa283ce6ebd21628
// input: apps/web/app/(main)/schedule/page.tsx 879105acc922beb301ed8262d68ddd7fd9054265c145cb07e81ebc113843e4fa
// input: apps/web/app/(main)/search/history/page.tsx 866a6231d710b0dfc68a2a8c07959895d36a8fdfca816d7387bf23a6a2dc4696
// input: apps/web/app/(main)/search/page.tsx 4d23bf311085491d8cb08b45dc7e664881e0f2c4c220f1386f45d1a0ab886c7a
// input: apps/web/app/(main)/self-media/koubo/page.tsx 15690a67fd304c19e37c240a222924c9913a135b7f0fdf7a1d3abc4c41db6f7b
// input: apps/web/app/(main)/self-media/wechat/page.tsx ff0c7a2a7d4814eb585b5e80372c4b65019c44a3576c0a423315e8bd6f1c53cf
// input: apps/web/app/(main)/services/page.tsx b54ca5c46d6700ea0fd78c5cac5efde5d04098a2be51feba7d745667d6dc7c8b
// input: apps/web/app/(main)/settings/account-deletion/page.tsx 83ec85d97d73cd2197bdc321fe8c35937fd5abf4391ad9292cca3ad89cee5984
// input: apps/web/app/(main)/settings/agent-security/page.tsx 05f814b69e0997b6fd53e7a9a6417dfb6c619c13d1fd68eeca2fc33481978db9
// input: apps/web/app/(main)/settings/api-keys/page.tsx a7dbc19c182b692c6afb78b272e168cb450c2233399d9683c5ad41765202f727
// input: apps/web/app/(main)/settings/authorizations/page.tsx 847e7c951ca4d05a4cf461ade162cd52778ae1aa7491934403c0cae6d6c60807
// input: apps/web/app/(main)/settings/billing/page.tsx d8a92d02f288e9c9e0b815205d839da1f2563cf3380469410274e4cfa63d1353
// input: apps/web/app/(main)/settings/connected-accounts/page.tsx 39b41e6180d9ec3fa4e8b681df8e16018f9b97ab8e0aea4d2851ca2d3a40980a
// input: apps/web/app/(main)/settings/data-export/page.tsx c63966d5a5472ca640c08fbb4fdb3f3a32a80fec7c23cfda4e2c7d1f47f26a44
// input: apps/web/app/(main)/settings/data-rights/page.tsx d98118d9aa0ecc779dae9d7ac2c7cea5a18155dee5a4efd2241e22da2b9527b1
// input: apps/web/app/(main)/settings/devices/page.tsx 1206a7074194088df1d3cc36e4c87d357efd74670b2a5add878cda1c7fee7893
// input: apps/web/app/(main)/settings/gateway/page.tsx b48c4ed6f100e0e6b85551c8b5006bacdb7c5181b0332fe9ca72de3c6f1f524f
// input: apps/web/app/(main)/settings/icp-record/page.tsx 6524629dc5a9d07d534922c7c447a7ad8e5f18f3fcb2540fe5a81bc69c287d4e
// input: apps/web/app/(main)/settings/import/page.tsx 62b119067133150e5b42fa270e63c14bc0e94b65631c99c9cf30134c804b027d
// input: apps/web/app/(main)/settings/llm/page.tsx 33971a847f01d8bdf10692af698fe91335feac6e9ed338a50d259cc3d29ace13
// input: apps/web/app/(main)/settings/login-security/page.tsx e29b6020ba38cd991d5b6d0b5b893759412e89ca7375dfd2a5c529c7ea3680cf
// input: apps/web/app/(main)/settings/model-record/page.tsx 488b25e709273e8adaafb8b163a3871bfd8748ebf343a2b2b30c89a8a5d7156e
// input: apps/web/app/(main)/settings/notifications/page.tsx 8cd79a473d89fa75ce4d09046ef082b92cc40b7640f41504ca1f3611cfec3cbb
// input: apps/web/app/(main)/settings/page.tsx ae53e06606812a78bd23b92aca1645875f05eee03158df5b650064eb48f2580a
// input: apps/web/app/(main)/settings/preferences/page.tsx 53752b98b2fe951040aa5f594b89062db89d7cba834b9485118c93c55d5676a8
// input: apps/web/app/(main)/settings/privacy/page.tsx 1d57451780c3c768332149d52d3c0772f294e5d26c238393748172b487ab36d3
// input: apps/web/app/(main)/settings/security-log/page.tsx baf124248d4cfe651196c9e9e1b2f7c7ae4ea4d6a381a9e3c88603b8319a8601
// input: apps/web/app/(main)/settings/tenant-apps/page.tsx 805d7fa445e38b1d33e20a74977a04375a44e7b12580700d6bf8dfae742ece81
// input: apps/web/app/(main)/skills/market/earnings/page.tsx e371d1c437a6c751148d8b340b3f948089f14f40dc9be59fd6de5ded832b6359
// input: apps/web/app/(main)/skills/market/page.tsx dc964f6dfeb6697d9a4a060db6af5c1b02a5ba9a6d42449441dbae6ff47c9aa1
// input: apps/web/app/(main)/skills/market/purchases/page.tsx 29e224767fae1a4862014006ac44fc29d18f4ab3f71924a90691e2a80607817d
// input: apps/web/app/(main)/spec/[id]/page.tsx 3be2488bcff14930e68424af1f674b5bf5de1f0550490d948646f47b267f3ef0
// input: apps/web/app/(main)/spec/generate/page.tsx 9754d641a14004f18e531dea4f1a06313c3adecbe6ab53685ccbe677f54c4ff2
// input: apps/web/app/(main)/spec/page.tsx 368171f9d49a73e7cb351cf9c9aa6037919bdd4e82829de770546fdfa7d8caed
// input: apps/web/app/(main)/spec/templates/page.tsx 2603a1d6f36ad74ed093c4b43c87e2a16d7e23360814685c9f49d5c50dd73421
// input: apps/web/app/(main)/sponsor/page.tsx 68880f94f6ba6021dd6f4353d3fd40a8b20ed6a6fa2dd24738f63b42aa01a3cd
// input: apps/web/app/(main)/stock/page.tsx b054bc79a8cedddbb06d9e303502b546b36861ff93b4ac6c3e9f23dd04171944
// input: apps/web/app/(main)/student/certificates/page.tsx 4da51edff23f399f4ca3daf054984bb9b4927cd2f089ebb44f04493bf3ce90a5
// input: apps/web/app/(main)/student/my-articles/page.tsx f8f5e9342b7e27d0d2e9416ea5e7be518d73d0d69c08df457f54e7d9a540c00a
// input: apps/web/app/(main)/student/my-asks/page.tsx 608c744804e8442000a3b93f419b839bbdec695fb71fab71cdf410134ec35ba3
// input: apps/web/app/(main)/student/my-circles/page.tsx 82131658aeb68aa2d7a61fb46cc2bc3036e9cbee156460866ea6b6e007a389c0
// input: apps/web/app/(main)/student/my-lessons/page.tsx 0f2f316b0d592760ded93c7f3d089972bb360b3b7754857d6c6ad950e8f180ff
// input: apps/web/app/(main)/student/my-resources/page.tsx e6d095a40bda6394a05ab904789c447e4254d79340ef5fd37627fe4a83cb9c3f
// input: apps/web/app/(main)/student/notes/page.tsx c14248916ddbc16ca814206311d5f7d187f6b612b90648601ee06e05b261cdef
// input: apps/web/app/(main)/student/offline-records/page.tsx b50d9eea6b2035000949eafcb42277180b0b96052725e8eb76a3e7a5cb065b98
// input: apps/web/app/(main)/student/page.tsx ddf93861c5043eb442931cf658862bc7e71bae1cfa006e7eb6e17dcf731bdb6d
// input: apps/web/app/(main)/student/papers/page.tsx c558acd229fa600ef140390c5fc9dc2d8fe2dedb0e0f7327483bc0dfafa51783
// input: apps/web/app/(main)/subagents/detail/page.tsx 984254f7629aa023a7c03c41296bd1170dd8a986e7d14635b8beb70d4b844a35
// input: apps/web/app/(main)/subagents/dispatch/page.tsx f859d64175f1993f9683305567ef22b0c316800ae18662b648e52a01131f4654
// input: apps/web/app/(main)/subagents/page.tsx 9315b6c2551b22fb91ace7a4c050508bd4b11dc4ee40e2fa73ceccb376911e4e
// input: apps/web/app/(main)/subagents/topology/page.tsx a8ad0c9d05cd458769053aee3a262e71b552362ef168940767c5fae1a7dd63b8
// input: apps/web/app/(main)/subscriptions/page.tsx dfa3ffa151c6ef795c00025961dcca0eff86626e571f0161fe85498bc3f12d38
// input: apps/web/app/(main)/super-agent/page.tsx 6840cfaf9d28659d0f4ec1a3698711b41bd00f4ad5dc438f5761bf0c03769b09
// input: apps/web/app/(main)/support/page.tsx 41bdec039e468b9c6e018f641791d62f182432db3eb3a49bdc9e035d1c04756d
// input: apps/web/app/(main)/tags/[slug]/page.tsx fa5f982a8331bf4ff999765de149ae077e3465a28474d546c208e0c6a6f2f6db
// input: apps/web/app/(main)/tags/page.tsx 1d150f9dca48e30f4fb4a0a73090b701c6f6567697451b57ae9c0ff65b2e226b
// input: apps/web/app/(main)/team-knowledge/page.tsx 4b4f649415e976ebad47f2e039d9ea6c9b58717283b5cc8feeb9cf754088c27b
// input: apps/web/app/(main)/team-memory/page.tsx 0e23650f045321e46398302a7cef0fe5e530f16b342c564257bc63569d58214e
// input: apps/web/app/(main)/teams/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/teams/page.tsx 15a211fa077a2b74d38c722e6d602a7f106bd5a676f17318a94d465e5fdd342c
// input: apps/web/app/(main)/tools/exchange-rates/page.tsx 8f005db110cd43e892241bbba57c0e7f62db59f082b75c59b59dfcae096cfdf3
// input: apps/web/app/(main)/tools/page.tsx 5ecca14027a0bb6fe56276f47fde9a6dd06fc80e628c523ae6335b2ce9a49791
// input: apps/web/app/(main)/tools/pdf/merge/page.tsx 53f3aea1eeddbd25d01c039f2d154f2dc33391b8ed7833e86eada6511c66c1ad
// input: apps/web/app/(main)/tools/pdf/page.tsx e82f5e57e3c59cf5f667dadd75eb4d7776b961632db48a4e4468a917418e728e
// input: apps/web/app/(main)/tools/pdf/split/page.tsx 1b2dfafc19420a596a4a7469ab37e8c3bf856af4cfd47bd239d8bd4b59023b8e
// input: apps/web/app/(main)/tools/pdf/watermark/page.tsx 6b4ac3bc37753606bc47e7aa74e2f51305b65f0391fe22580903cd8eacf47329
// input: apps/web/app/(main)/tools/voice-stt/page.tsx 6c2991c65275a9698fdaa99655bad4d46cd867b1ac3f4c5d94fd3d081dee672d
// input: apps/web/app/(main)/traders/page.tsx 89061de0b9ecb3c4646a3cf21a0dfdd4c380f088ec6e7abd6a6fec6f52dd5c13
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
// input: apps/web/app/(main)/user/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/user/profile/page.tsx c97f5335cba6921cd5f1aeed439a26958888204aea1df2b2ca5d3ed38338e8f2
// input: apps/web/app/(main)/user/qr-code/page.tsx 0449910812e78aad9b6555f8ff2a8adccde7788535406624ca0b1b5d752dfdb6
// input: apps/web/app/(main)/user/realname/page.tsx ad56d5086fb8f60cf90a81375acad889d9bff53c907dc57156465c640c353fec
// input: apps/web/app/(main)/user/sign-up/page.tsx 11b6b680c205a131b4f813e4bfa5bd51c568a05692f1bf89913232656f6f0ec7
// input: apps/web/app/(main)/vip/details/page.tsx d4a663c1f7dff816a226cba08b4ed2c393d72f536433c3f3947f7ab71de61e9e
// input: apps/web/app/(main)/vip/enterprise/page.tsx 037b8ea8e9a83823d997a08c3ab2949d121c701947bd4ec1a9e0958b5cf3df12
// input: apps/web/app/(main)/vip/license/page.tsx 1833886c3723f477b6dadd5216a51aec67525b8812d20a2f41266bea53007e0d
// input: apps/web/app/(main)/vip/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/vip/referral/page.tsx 71084773c75fc40573b089965a9f41f55cd4de9b70509527aaf2c2e754f9ebea
// input: apps/web/app/(main)/vip/refund/page.tsx 370a35008f2e7725fc536d4e88c3846e998d2fde4545b2e7b853037fbf63fe10
// input: apps/web/app/(main)/voices/page.tsx b9eba5b74277ca500531ac419cd7a8dc8e487fe07744493124debd42fd0f4dc7
// input: apps/web/app/(main)/web-tools/page.tsx b404379915537504eefa523e812d94487cc5e3c56e4dfc8d8be2696ac10e7581
// input: apps/web/app/(main)/workflows/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/workflows/instances/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/workflows/page.tsx 230bf5ae81894d610e7cd6802b5d2556f605e92d7dcdccf3c724824af123a2a1
// input: apps/web/app/(main)/workspace/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/workspace/page.tsx 36c64ed75b0fb52b0a869ca98cf809206bf219404cfaad48d999f397af8057d5
// input: apps/web/app/(main)/workspace/permissions/page.tsx 7d8e845ccbf94d2df009feb85a8c8a7eac3faf7fc422e00742cc0c929385ff17
// input: apps/web/app/(main)/zh-TW/use-cases/ai-design/page.tsx 460fb547daf15e5aaef1ab6dba006ca0739f34070a55463bf8ba3e7e78f0c4d4
// input: apps/web/app/(main)/zh-TW/use-cases/ai-edu/page.tsx 1a771a21c8313e35122774527d51ee0234db7d82e211bb65b7b5530b7e9bdd68
// input: apps/web/app/(main)/zh-TW/use-cases/ai-marketing/page.tsx 4a6f03c184df352ca1a9f00f0d80062e658506ef25a1826a78397d0e6c7b80a8
// input: apps/web/app/(main)/zh-TW/use-cases/ai-research/page.tsx 8ee2a70cfea2fec75cb82690aa8256c1a07f6474d5732180e81f125a3009024c
// input: apps/web/app/(main)/zh-TW/use-cases/ai-translation/page.tsx bf83db981a6cc5bd0e3ebb5684111c70ef30a2cd14d073ce1cba4e676ddfe1ee
// input: apps/web/app/(marketing)/page.tsx 74088d1161d184463680c0d55c4f4b61d623a4c80d4a6c3206cf11cf41da5d3d
// input: apps/web/app/browser-pip/page.tsx a698e3124224fcc0ef69cadd6004e91a50090b2ba44a55ed2db654a74810526a
// input: apps/web/app/en/agents/page.tsx bc9c591c469658c84833978e9d13d187d04d13591fc46a4c7c2dc908828c0fab
// input: apps/web/app/en/docs/page.tsx 954246816619ce508f01b5437eb42571cd2b5bdab655630753fb57937af36fe8
// input: apps/web/app/en/models/page.tsx 4a806616c4fdb5dce45dcb83a7f2cc77e5df135ab188dee682a176faeaa5152a
// input: apps/web/app/en/page.tsx 67bed543713a87cc94f82d770881092d3e0441613b3cdec470e279c57bc8ad8c
// input: apps/web/app/en/pricing/page.tsx 1a4b4a49e7f47969505ba9a78f6c75d61befe75db9da9482d8cd203d8add940d
// input: apps/web/app/forbidden/page.tsx 7e66da391b84e4d0d9f04663f7080dd7ac926b44bd5823780a5e3bd88d9d990f
// input: apps/web/app/gen-ui-audit-verify/page.tsx 23578c6aae8c3e37d2d647684a37dffa129e7275846fd5424ea050ff8e43e8b2
// input: apps/web/app/h5/share/[code]/page.tsx b48a6076a83aa342979dc8836ec0553d390d0c2cb5bf214dc6df3314680a4adb
// input: apps/web/app/login/page.tsx 3f64d0db525b883d412f8b20361a03067da26adac4823aeec328fd0ff74e89b5
// input: apps/web/app/m/master/page.tsx fe5e1c88e441c7b62abf1fc762cb8f2af221023a8c4fccbc4e9386adc040dcf6
// input: apps/web/app/sso/[provider]/page.tsx fd34930f90d675b52341e38b24b81dd11ee6927b07fba100795a7406f63b748a
// input: apps/web/app/sso/auth/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/sso/dingtalk/page.tsx 64f99922068bb205c61f970f25e60d57130099226a50b9e87cdda19264463459
// input: apps/web/app/sso/login/page.tsx 21481e01d3da5a4832d7862a1e6fef62bcedd41cfdee76c0da05580892053077
// input: apps/web/app/sso/mobile-auth/page.tsx d8b403646e6fbf3bd96c2e2d8644bbeb3d6b54726fb0d5504a850a65a87874f3
// input: apps/web/app/sso/redirect/page.tsx 40d0ac188a8a074c5fa4d7eeea970e4e71be595375fb6213646a9a40afe38e28
// input: apps/web/app/sso/register/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/sso/wecom/page.tsx 35efcf616fc264c76204fb3d155f464682cd239b37965652b930391e0e7144b6
// input: apps/web/app/status/page.tsx df2477c6fdbbcfd21c879040566b552a9a439be0b20ad7c49c255b83e70cb47d
// skipped: excludedTopSegments(sso|h5|api)=9 pages; duplicatePaths(保留先扫描到的)=0
// generatedAt: 2026-12-20T15:18:52.799Z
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
  { path: '/community/circles/post', param: false, group: 'community' },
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

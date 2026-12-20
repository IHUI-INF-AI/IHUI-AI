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
// sourceCommit: babe8294c1114176cd2961aa71ea3436242b236b
// inputsSha256: f83a75d21c867b7302ef11253d4d66a7add78d37d9ae62b0021efedd9820c69c
// input: apps/web/app/(auth)/apple/callback/page.tsx 89fcde351942f1e6cd19e976c3fec39222e80a77396a1d413d16f450d9f95cd8
// input: apps/web/app/(auth)/callback/page.tsx 5c520fe4b95ed2f55bc6ec9b171f5cdd1deab6834238931021082337e3fc26dd
// input: apps/web/app/(auth)/forgot-password/page.tsx ebf3e4b50c09d9871131b9fbdc5cddb79c0f9c73bc5775c5ce56dd08a0fa2443
// input: apps/web/app/(auth)/google/callback/page.tsx 778afef2ebe7dc574ecbccd2167821beeceafc85382cc082b3f6786d2c6b75be
// input: apps/web/app/(float)/company-float/page.tsx 1515b9021bc311a061e16918b71166f58fb35c5a26f96ee554f4c64e5f095adc
// input: apps/web/app/(float)/master-float/page.tsx db75ed5d8a949fb42faac4bbed14c257ed30bcac8ff5216a858a34b22af45872
// input: apps/web/app/(main)/a2a/page.tsx 88db18d320afb13a39caee09af8c2cc708cfbc7da62d68285dc436341cf71789
// input: apps/web/app/(main)/about/page.tsx e4da87e33fd75de0c793af97c5b89a73f0ccae6d409ad55be622611b367317be
// input: apps/web/app/(main)/account-pool/page.tsx 06357f93daefe85896093a9a29d66c5e88329f0c15593d61cf7578c42152432a
// input: apps/web/app/(main)/activities/[slug]/page.tsx fa5f982a8331bf4ff999765de149ae077e3465a28474d546c208e0c6a6f2f6db
// input: apps/web/app/(main)/activities/page.tsx 0091bc2daf26a2daadc2e81530e45d27c810c3854c84e6e20d4457d4e632b34c
// input: apps/web/app/(main)/admin/agent-rules/page.tsx fa1d453783e854bf22d8d86481d194f233e3684b07081b6408ac1d6b7bb22f22
// input: apps/web/app/(main)/admin/agents/categories/page.tsx d734f7156d5a8b8a905d20dd0a63c17d2c6e70267ee693eb33e5600e5e5b2079
// input: apps/web/app/(main)/admin/agents/examine/page.tsx fc6b1c048fc7a8a966e323316e12afdb20644a2acffd834e18a381c1d5dca79b
// input: apps/web/app/(main)/admin/agents/page.tsx 4deac941e6be65d823c5bba601190e2ae812e79244555f51f80c86e05bf8b274
// input: apps/web/app/(main)/admin/agreements/page.tsx e48a4b588c97791113c9efb964c089123947fd503a262e4114b51464ed1edb7a
// input: apps/web/app/(main)/admin/ai-cost/page.tsx 632dba7d5b996927d39780c1f102d1c05a83d7f5edee6a61e8d9463649aaeeb9
// input: apps/web/app/(main)/admin/ai-feed/page.tsx c7be776b543b78338ffe5dd43066ae7f1960fc33d4cfabd1791da30f2493480b
// input: apps/web/app/(main)/admin/ai-metrics/page.tsx 583f78e76718c082a299385c0d5185aaf36a3d23a8581c4e9100be3c639d2d48
// input: apps/web/app/(main)/admin/ai-models/page.tsx 0a555c763788b5512f52202751b12f8ff80a074024db49f7d3a3eb25d056834d
// input: apps/web/app/(main)/admin/ai-pricing/page.tsx b4e52beb0a1ffbc52f51302c91c37abb0409ec29e4f788dfc5d0de130dfc5b66
// input: apps/web/app/(main)/admin/ai-skills/page.tsx c864be18c8995e2f7d9d1f1f13ddc4b1e5ca1bc5360c1003b5e860df6a239bd6
// input: apps/web/app/(main)/admin/ai-world/sites/page.tsx f9b7a0ac440e7f76c2182871fc77a4126cb481eda0fba341258989fba1c5c5b6
// input: apps/web/app/(main)/admin/announcements/page.tsx 6a016c10dea7e75b4c8ca7c0b68ca56c36e0826ea9c09638b8d3ac87ebe17ff5
// input: apps/web/app/(main)/admin/articles/page.tsx 62779e562c21b2963eb27a0ffe8df61211662a04d69e18e6c162c90860dd2b9c
// input: apps/web/app/(main)/admin/asks/page.tsx 5afab9a01b16b764660948859cdf914cf8c5febca11f7499c8f4ce69b9f51ad3
// input: apps/web/app/(main)/admin/auth-user-vip/page.tsx faaa186be37ab40d8df8b47fc5ff7bb8cfeeac1680a40c475a55f31466826f33
// input: apps/web/app/(main)/admin/backend-health/page.tsx 5f93b2004b3ebd1a394f1cf9813fd8aca6eb4be4c4c84755a3842e8c55c7d1a5
// input: apps/web/app/(main)/admin/backup-jobs/page.tsx f18fb1fe73da3b4eab504c36159919afd77a46e32be3454d5525500839af241a
// input: apps/web/app/(main)/admin/behavior-analytics/page.tsx d041685ea34c1cdc47b1e063fdab1073783369321723ecb89fcda1d5b569e5b9
// input: apps/web/app/(main)/admin/behavior/page.tsx 8314134469cff1a38b64d93dadd5246f742fd41383b544931e28955af3e6d35e
// input: apps/web/app/(main)/admin/bi-dashboard/page.tsx 051aae60d4ff2fe595a4f3b03d71b8a66671d2a2d7016620551c822db56d16e5
// input: apps/web/app/(main)/admin/carousel/page.tsx 6bd992ff8533550a2ea76306b06b68441949bde164b87b74e254a6b71546c9a0
// input: apps/web/app/(main)/admin/channel-quota/page.tsx 9463b2e8a844492ed78b29531872e9f62d536fbc472ecd8271d9d2238ca4c3c3
// input: apps/web/app/(main)/admin/circles/dynamics/page.tsx 2f72d5fdb37fd7f8af350396754181e26d640b200c00ec29f537b8646f201cd2
// input: apps/web/app/(main)/admin/circles/page.tsx 0da7e4b344b6c730d80c4c655e3f266ea5a0f40eccc379373d22e0de22b9b714
// input: apps/web/app/(main)/admin/comment-logs/page.tsx c6aba4c1ecc6f8d83fea9c88f1fbf16e28b2d91f6c234ae6288dde7fd3e1f23a
// input: apps/web/app/(main)/admin/comments/page.tsx dffdb0f88565603d291f4a7c982e72f253de34586f07a09f84bbad340f470dad
// input: apps/web/app/(main)/admin/configs/page.tsx 33f97579086828e65cd0d3998c3ccb33c07ce8d4c4bfb739b5c6f9302cf003d4
// input: apps/web/app/(main)/admin/crew/[id]/page.tsx f82e73834a671e4ffed1452e0c58fe5291cd024508158fef098dd783428cdcf3
// input: apps/web/app/(main)/admin/customer-service/page.tsx 730f18e3f6733f8e84951a51b36041c63196f7f0f4aa1d2d0df14c4412348329
// input: apps/web/app/(main)/admin/demand-audit/[id]/page.tsx f82e73834a671e4ffed1452e0c58fe5291cd024508158fef098dd783428cdcf3
// input: apps/web/app/(main)/admin/demand-audit/page.tsx accbd5bedd8e68d8ec176d580f95303f5c233765bd044a7e66db0ad0ec02627f
// input: apps/web/app/(main)/admin/demand-square/[id]/page.tsx c7a7b4dba7bab933d016f4e314f508497ba399a8cf74771b6e130db9c287d00c
// input: apps/web/app/(main)/admin/distribution/orders/page.tsx 36b297a3dbe68e0d55e001d22d75dd76018ae79a095716302d681cfcd7400e76
// input: apps/web/app/(main)/admin/distribution/page.tsx a6de15c0c1adbc5a8db73cb0318a398112b326644800adfc4828d857dd479dad
// input: apps/web/app/(main)/admin/distribution/rules/page.tsx 215abc0e65cc1368270f1f4200347905360a90c5317da9dbed1e0a95cba1d33a
// input: apps/web/app/(main)/admin/distribution/settlements/page.tsx 9864482d26f24f786a9f70d6657fd2f9983e27519d4d70b71034ecd0788e6f9b
// input: apps/web/app/(main)/admin/downloads/page.tsx acd703639a9c47d94ac72ab8567778b34179b391e7cf1da0a6581931a15e9445
// input: apps/web/app/(main)/admin/edu-settings/page.tsx 6691e6910993300e8d039ea6404afb4c9abe8237aee3b58f8e084d732e93f7c1
// input: apps/web/app/(main)/admin/edu/answer/card/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/admin/edu/answer/online/page.tsx 21e289fa1ecbaba9679fd9d6b9098b90bed1008b6a13c13b7ec4c7742c718d38
// input: apps/web/app/(main)/admin/edu/answer/programming/page.tsx 945d9636b6bd7084860854a75324ba5ba63ef5b21ec01f119823e5df336b586c
// input: apps/web/app/(main)/admin/edu/certificate/issued/page.tsx 00136dc0d39b737608fdfae90f57e65b0f272c28a0cff25ee67e57c8d8ad0453
// input: apps/web/app/(main)/admin/edu/certificate/page.tsx be6992ee0ba2d8921d380fd905533d53081f9be6e82ebe7c245c491014d27db9
// input: apps/web/app/(main)/admin/edu/certificate/templates/page.tsx a3eef76ac6546b0d6c391c5baa17e100d25b25461089fc4f28412630923485ac
// input: apps/web/app/(main)/admin/edu/class/members/page.tsx 5a22fc83d6919bd38c10b4f7e20fc9d1bbf995123784e2c59e26b649757de861
// input: apps/web/app/(main)/admin/edu/class/page.tsx 707a1342b5182920d484be2d51123a2821b7af9d65116206e80f5f30c935323c
// input: apps/web/app/(main)/admin/edu/class/schedule/page.tsx 000d6924632509408484ff389fb3f2d7c8047c9b4497341d4511030d630128ed
// input: apps/web/app/(main)/admin/edu/course/categories/page.tsx 3ce76a9427b29518ddc4c7580fa364e2d462659733116e3b45999e87549a3e6e
// input: apps/web/app/(main)/admin/edu/course/chapters/page.tsx 055bc57c54413be88e12c81983331734c5b4247d3b3a643ce1cd2b04d044551d
// input: apps/web/app/(main)/admin/edu/course/page.tsx 566e9de2845c0c054a893a60a29f9544a0cf263e98c7a1da073ed6a20770e83d
// input: apps/web/app/(main)/admin/edu/course/pay/page.tsx 0b4737fd92b5884ea51c63dc023ee5b5715ece2542067728aaba3b36325f7eb2
// input: apps/web/app/(main)/admin/edu/course/trash/page.tsx 3223ef293996ee81e50922bb363b07a187a0171e5be861d79c5ee81da6f92ccd
// input: apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx 2da15f77f7f48cd89840a2d9c7867d7f3c25bb6da8b52eade198698ef70c5ad7
// input: apps/web/app/(main)/admin/edu/exam/categories/page.tsx 1f655c33d4728664c29de6f2504472697d426e1a1eff85a70f78804541ac0b3f
// input: apps/web/app/(main)/admin/edu/exam/grades/page.tsx e6f9a8cf64a79b20b368076f472bb878f162c776833a92d58bff475bc73bbb7c
// input: apps/web/app/(main)/admin/edu/exam/page.tsx 2e198019295204f7dc28f0d80137f11cbe120a055364a9f81b5e70e3d29492ee
// input: apps/web/app/(main)/admin/edu/exam/questions/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/admin/edu/exam/ranking/page.tsx 279b66ee9f245f983c7f4e8e361aec4fb2b123c3f1bddb2c85089bb4b2494b82
// input: apps/web/app/(main)/admin/edu/exam/records/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/admin/edu/finance/invoices/page.tsx 22236290154ee5a64789c7fcbc87896a231f32be3f10a97946f54d9101544b46
// input: apps/web/app/(main)/admin/edu/finance/page.tsx 7ae8d7672c8e90e0b78e5adb67398605719f07f0b6958112f3d4b2eaeb4fcf27
// input: apps/web/app/(main)/admin/edu/finance/statistics/page.tsx 3579543432af00e9ac506049b48edfc555c5d127039c1590f937b95b8b7001f7
// input: apps/web/app/(main)/admin/edu/learn/community/page.tsx f5348462ba25b7406dbc1d0352542978ab1e89a87704acc13a02a3976219d5f3
// input: apps/web/app/(main)/admin/edu/learn/homework/page.tsx 53f98cf32e52bfcf1bc39fabfefd6a04d8f3b3515c06e4373e6b5288437be412
// input: apps/web/app/(main)/admin/edu/learn/maps/page.tsx ce1f5ef7cbcfa6a8c6d1cfb1d8d8b6049d4713222401f8325abb4555e342e762
// input: apps/web/app/(main)/admin/edu/learn/materials/page.tsx 86b388ac500776fd3fc082a0411401bea226628a15962f76bd0ede293d0ef20d
// input: apps/web/app/(main)/admin/edu/learn/page.tsx a2e7cd1ce50e4ae377d7e17236f4dadef8d63ecdacc974b0427d26203f83465d
// input: apps/web/app/(main)/admin/edu/learn/plan/page.tsx 52094cde37a5e5512cf19cad937e7d4b0b26c6bb66a24f12af8ab4d8bed1ac49
// input: apps/web/app/(main)/admin/edu/learn/recorded/page.tsx f18d9f45ce947842aba767ad2eceac498dd7379ec6bb157074f35ac0d567df76
// input: apps/web/app/(main)/admin/edu/learn/records/page.tsx bdc82a8c7a250182a41d6e8853ed0e88c2eca306c10bca4b8b8843dcb3b38b07
// input: apps/web/app/(main)/admin/edu/learn/remind/page.tsx af23587d0253e27566a1a08460e257c84b783da430dd3101759545a4b0b89f68
// input: apps/web/app/(main)/admin/edu/learn/signup-batch/page.tsx a3ff9e5163744d5abf707e877aefa7771c1fc22e5afb206e10233f9dc5345eca
// input: apps/web/app/(main)/admin/edu/learn/signup-batchlesson/page.tsx d1ed67b75de41eca78160d09b8548d01cad5ba5cad281d645b4d2dbb2a590ec9
// input: apps/web/app/(main)/admin/edu/learn/topics/page.tsx 83083d7bd760c64998a48abd200313d4eb1ca7b281ec612e67150cce289eb8f7
// input: apps/web/app/(main)/admin/edu/page.tsx e07b593c569c009d1d4d6cbc72906b967568e3f6b756878821d2b603b29efd4f
// input: apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx b823506c52280cf3be3e8ee4f7942a1968e42fd75fdaed441904bdcef2e17687
// input: apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx 4f3a4ba1cf88389bd22a24f621f95f501917d675ebab612d56916309615e20d5
// input: apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx e41bfdb82525569cb1246c5b2f52d692f8321e7f9f1857498dc6021e0627c74e
// input: apps/web/app/(main)/admin/edu/reports/signup/page.tsx 5d94e796ceb4759f3d77a3f859f54954d9ecdf5a19e51213572fc25bc08179f5
// input: apps/web/app/(main)/admin/edu/student/detail/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/admin/edu/student/levels/page.tsx 0dc3e1f097c586e2f682903797307138691fe1e2382a2a343213c3cdbc649d38
// input: apps/web/app/(main)/admin/edu/student/page.tsx 9de1a0c4de756721e8b32f98e3bdc26b1d8257ca49317da4b14b251c82b758df
// input: apps/web/app/(main)/admin/edu/teacher/detail/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/admin/edu/teacher/page.tsx a8411c6fc59ba680e914ee8f39c29d0a8028e5d5d9b744fd6dd221cbba5a101b
// input: apps/web/app/(main)/admin/edu/teacher/review/page.tsx 7b34441d1eaf6eb960fba3ecb000cbbe5ee95e13386710322f2d162c46364a2b
// input: apps/web/app/(main)/admin/exchange-rates/page.tsx 64795259babfa8dd27b05bdc9d441f50f2040c3d11113f40078762f44008b675
// input: apps/web/app/(main)/admin/feedbacks/page.tsx cf100bd467be8b039273efbbb080a321d38178b9e1d4bc970c3acb7fcbcaacc0
// input: apps/web/app/(main)/admin/fiat-account/page.tsx ef6d18a990564991f6548a1f92ee1ca795138dacbf7cbe208982df52ab044d03
// input: apps/web/app/(main)/admin/gen-apps/reports/page.tsx 6b979019a76134c28ebd98bac379abc039cc509faea134e18530f40b2273cdc1
// input: apps/web/app/(main)/admin/gen-ui/ai/page.tsx d93a2f46b8603bec82ced0f8162d83a830129b51cb13cb66ee0703ea560d5636
// input: apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx 63f14ee46d2f125be24b183ff03c9a20f4d0f7ba121df92542854d573175cfab
// input: apps/web/app/(main)/admin/gen-ui/drift/page.tsx 7948ecbebfd6a10e18f65b3030defeb1f82375bbb909c8ef033aa2527a0888bd
// input: apps/web/app/(main)/admin/gen-ui/page.tsx ba4d18e32eb4d77fe0a702d11482fc9a764ed35e973d70cab50534cd832dba64
// input: apps/web/app/(main)/admin/gen-ui/preview/page.tsx 329989292be2130ed497d69ab98ba06702ceb79dea3896e53d52a3883ef8b8e1
// input: apps/web/app/(main)/admin/gen/[specId]/page.tsx 53c7dc6676b26159a24f89742e1085ee7e1f5eb4a42bc3065df8523c03bb64ca
// input: apps/web/app/(main)/admin/hr-approval/page.tsx 766ffdb4dc1e8a05d427cb5d2bf5ef556d02dc3e6dcb73a01ec42b43107e85e8
// input: apps/web/app/(main)/admin/hr-attendance/page.tsx a1e06b6c23df8b3ee47b763af00591086767e876e5c0eeb999777c3cccffa2c9
// input: apps/web/app/(main)/admin/hr-data/page.tsx 686b8280be75e36b2778ab26af0630681a6554e8e3b5ebf567f8c988b2280ffe
// input: apps/web/app/(main)/admin/hr-lifecycle/page.tsx c54f8b4a014a688eaf4e85a0bd9633ff76b66dd5b069a129db40834692777b75
// input: apps/web/app/(main)/admin/i18n-dashboard/compare/page.tsx b154d29417724de5494d4d3d0e9129564ca5eac1c35fe8cc0c6323d2eb83029a
// input: apps/web/app/(main)/admin/i18n-dashboard/missing/page.tsx a5510e15e86fc68a1ab7c5b1c89a018b478cc76f9a252d66ded119eed5a1f590
// input: apps/web/app/(main)/admin/i18n-dashboard/page.tsx 89bd544830b03ee245184eb17256d5ae8e9b4b79d9acd9b5a6060783456ff5be
// input: apps/web/app/(main)/admin/im-channels/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/admin/invoices/applications/page.tsx fe20e66fa6e1d03271cc92d353b89399c308596f409ba23d5998c4fb8d0004da
// input: apps/web/app/(main)/admin/invoices/titles/page.tsx 1083efa119b513e4531a607e7242cc968e4b4a8394ad95dd3f2898b64f3b8051
// input: apps/web/app/(main)/admin/live/categories/page.tsx 79a1cc0d600581d79efe1e5eae26dda54b56022bb74b0c14a35dc2d30e72a892
// input: apps/web/app/(main)/admin/live/lecturers/page.tsx 73ffe5b3ea6f4a3891145c2b56d7d3b4593da2dceb3af6de95a7e99141bcc644
// input: apps/web/app/(main)/admin/live/page.tsx 6d48dae83d461aa4048b3c07933392fb43a191283a7b25e23708cc395022679a
// input: apps/web/app/(main)/admin/logs/page.tsx 06664bd78ee28a5a45ee5b6581ff2e1e875f59ebc2931702d2390cd407069271
// input: apps/web/app/(main)/admin/lottery/page.tsx 5347314fcaf388661c8d8a8cb71cc478d55651e84f2326c8d6270472734435ea
// input: apps/web/app/(main)/admin/member-groups/page.tsx 04ab6779a0d82a40dfc17c834d15fadd7eff2bd80b67f070a99b81088ddd4874
// input: apps/web/app/(main)/admin/member/blacklist/page.tsx a7fccae2920f104b2f9aa9885aba0c063e721b245fd7d02f8bed266cdc660678
// input: apps/web/app/(main)/admin/member/companies/page.tsx 308dfcc0467a362a7d5a14a12ae9dbaab4b38778b8c71b776736117a78949d8a
// input: apps/web/app/(main)/admin/member/company-types/page.tsx 37cd6de67955d47b5dbd1447f056afa0fb44c3607d2fd001b01e36f27f314233
// input: apps/web/app/(main)/admin/member/departments/page.tsx 28ec7ab0749406a0c2f03d125c55100df69a64364351438853fc0b619bddbaa2
// input: apps/web/app/(main)/admin/member/logs/page.tsx 3cf3380c284d969af5b0278975a951b40a6b2c2a9c0ead2d2e3a839a2fcc93be
// input: apps/web/app/(main)/admin/member/unaudited/page.tsx 9c80b9a2f9f9d25843b581f017bc9d766c5d524c49c408178160c19731b3405c
// input: apps/web/app/(main)/admin/members/levels/page.tsx 51501b24752fd426c511f040db159db1f32b956e0dd85da372e2c98177ea33da
// input: apps/web/app/(main)/admin/members/page.tsx 98c6184c3e9323cb7843d596d04fdfafb5b60a249f353680700598855b669ee0
// input: apps/web/app/(main)/admin/menu-permission/page.tsx 24837508067b066b17e48285bc722642cb68fa3ffcf54e2597ac2aa4ff669a5c
// input: apps/web/app/(main)/admin/menu/page.tsx e0e7f336a9254ec49617f83584a41bbe5c629aaf33dd9ed1b7f93e5ac013e567
// input: apps/web/app/(main)/admin/meta-learner/page.tsx ebe27443c9f0f591fc825e9fcfa4cd4dd26859d20382495a82e8af56150d4b29
// input: apps/web/app/(main)/admin/model-pricing-console/page.tsx 33c8e9aa531aeb831d97b64e32f5a5c8d7f6e3cabebde8f51627168d8f59b079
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
// input: apps/web/app/(main)/admin/online-users/page.tsx aae76eaac65ddc4093bb94e4d1dc4409b9169057632c73d9630f3162b2d042a3
// input: apps/web/app/(main)/admin/orders/page.tsx db2fdbbeb49bd60b2bdabdb8ed738daf4718190c8ebf18f3b7b82992e46a0b45
// input: apps/web/app/(main)/admin/oss-config/page.tsx 79ab7bc3a66be75e0d683f09fbc7d44cd7eeb686bb7faedc04ead40562252038
// input: apps/web/app/(main)/admin/oss/page.tsx b7f500ae13f4e39beba96eb2db2a1d9744ab66bc836b1a938ef0d9efc17fb15f
// input: apps/web/app/(main)/admin/page.tsx b4597a7bfefb972cd43bd07297b4319df25526c83de079132df0695ade9a707d
// input: apps/web/app/(main)/admin/point/page.tsx 511d7196c5d7304b1b39c46110a0cdacd7b7fabd5d13de1bdc5ae08d86d3f2f9
// input: apps/web/app/(main)/admin/point/records/page.tsx a787d62f9d1a8ac402213d45b469555a5f653ea7f2fa6b93d0e3dd2f62b7c01d
// input: apps/web/app/(main)/admin/point/rules/page.tsx 05fc7991fee0c6c9ce493a22a05dc60994a56f369baf735dd57c99b49f1670b0
// input: apps/web/app/(main)/admin/points-mall/page.tsx f90ee99f3d4624a40eab3d95be837eb7eac765fffcfc8eae072c459d3afa59b9
// input: apps/web/app/(main)/admin/post/page.tsx 9f7a4542a3fb24f9ce0bf1f1eb870d72320a46ba6899653d4442fb45fdce8b24
// input: apps/web/app/(main)/admin/private-letters/page.tsx d6653c48b2b37b0e14660ba07ae8327f230757723446dccb583d1ca68cd47fc4
// input: apps/web/app/(main)/admin/promotion-rule/page.tsx 6451ed36f6755c7dd2a3c4102af3b220730bf7a6524444f1fd581cb6c4f88b3c
// input: apps/web/app/(main)/admin/providers-health/page.tsx d04f85ca59dc403ea5c10e151aa05a3b8ea5fb0d7ac7225428fd5bedab743034
// input: apps/web/app/(main)/admin/refund/[id]/page.tsx f82e73834a671e4ffed1452e0c58fe5291cd024508158fef098dd783428cdcf3
// input: apps/web/app/(main)/admin/refund/page.tsx 06506b6e07eb70b5d6b5c3b51de0f64ba0fdeeba03d4e0e13f980b7ea7b342f4
// input: apps/web/app/(main)/admin/relay-param-ops/page.tsx 84022e62acfd1531c589b5229e4cc60a27c5716f1a8d56c967619378737c9f0c
// input: apps/web/app/(main)/admin/relay/account-pool/page.tsx 739562afbd6c08d42f50231741260b1a1cb61ef2e978aeef91209cafa407cd3e
// input: apps/web/app/(main)/admin/relay/alert-rules/page.tsx 61f248b70f76fdb48c75e164ed82f0f989608ec91e80e1908aacec5b884310d7
// input: apps/web/app/(main)/admin/relay/auth-sessions/page.tsx 5811df987704cbe51c09c085542a5c464a50c374d9d7e4f74e74a3868fe111bf
// input: apps/web/app/(main)/admin/relay/capacity/page.tsx e7febd454bfcd1fce88f4a09768cac2587eab575e6a2b2029452ae8b69b542cc
// input: apps/web/app/(main)/admin/relay/channels/page.tsx 8c3eb50c44a4ca2413bf9b3ea3fabcb3305044486193c256c9f8606f6daef18b
// input: apps/web/app/(main)/admin/relay/data-management/page.tsx d2191419fea93bd9da98db36b2adbd88d16623f26baf339802339f28bbada52e
// input: apps/web/app/(main)/admin/relay/discovery/page.tsx 55c6c882deec7885eeb25be5a905b9302b2362f17f1472049ceb80811cb986a5
// input: apps/web/app/(main)/admin/relay/enterprise/page.tsx 694da7fddb5baa916f7bb8fa14ab699794e140ccc5437fd992dc881eb59cc9c0
// input: apps/web/app/(main)/admin/relay/error-rules/page.tsx f1ff53751fb46f4e08c1fd264e62329e6e951cb3c431466783394e240cd81547
// input: apps/web/app/(main)/admin/relay/insights/page.tsx dc547143a35aff3f88c941cdc5b0ce1caece7f53dd73d31cfe1d5b544ac768aa
// input: apps/web/app/(main)/admin/relay/key-pool/page.tsx cc243ee03fc2e6a18d61c357d7887a26d5fce1eef7fdad220ea3b8f2bfcc23c0
// input: apps/web/app/(main)/admin/relay/key-scheduling/page.tsx 0690ca4245d73e754592cd08a8aa0f06cdddd0186ab781fc18866e7556f073ef
// input: apps/web/app/(main)/admin/relay/logs/page.tsx 5a4301f9637736e0d718a2e943022392c8bc43cd8e862c80fc024bb304f0155c
// input: apps/web/app/(main)/admin/relay/models/page.tsx 7fb87e1e80f7ae9f93dab53949aa56d8da2bae07d97b1882a5c819369be961ee
// input: apps/web/app/(main)/admin/relay/overview/page.tsx dc399e078094b94a303c322f5aded7fb49390d81544d50428a9df834bc7f5506
// input: apps/web/app/(main)/admin/relay/page.tsx cc2d6451c8fbdb4eadb33a95efd0f577ad0d1277ce59a40bc831d69202d1b2a7
// input: apps/web/app/(main)/admin/relay/peak-pricing/page.tsx 484ad92a27cdabcd7e5b48f658dad34b5b25a65a96e8a8c9de9d1a0554e42cad
// input: apps/web/app/(main)/admin/relay/plugins/page.tsx feea91a05526fa3d7b5007ff1cceff42e72de28b009dd4c6cc3ebb0d38ede832
// input: apps/web/app/(main)/admin/relay/prompt-audit/page.tsx d242aa58a362099916ed83d4887d769c797e4be33f269caec48c9a0b211e6ff6
// input: apps/web/app/(main)/admin/relay/tasks/page.tsx acda5ede0eeb6c30d98f95ada0dde479a4925b5c82f746a84d936b0e9d41a27a
// input: apps/web/app/(main)/admin/relay/user-attributes/page.tsx 250b7ed2fd38c91c4a3980dce6524f9376b9db1adbcaf785f11786f7108e23e7
// input: apps/web/app/(main)/admin/resources/categories/page.tsx 5af796cf40f01c11940a753a905928e27857f80e742a562ebeba8bea6a6c9f79
// input: apps/web/app/(main)/admin/resources/page.tsx eb05b9838de95833873e084f65134c37df1352e1feb95497c157eeddf12e8daf
// input: apps/web/app/(main)/admin/resources/product-categories/page.tsx 0e9c8d31b022264bd6d4f30b67c57feb360afbefb3ebdf04a75a81134f32ccfb
// input: apps/web/app/(main)/admin/resources/products/page.tsx a72a50e0ba941e38a589dd8ed838b855750373fca32c7f21d329ec5e48f4048d
// input: apps/web/app/(main)/admin/resources/tags/page.tsx 3a2a2ebf15784267f265f8ba3133f68b22157b77a7e5eda69c476bed2f944cd1
// input: apps/web/app/(main)/admin/revenue-stat/page.tsx 28d5cd349bba1cf1271069d72096014af4b64cd27dd5870cc0533c71359b1111
// input: apps/web/app/(main)/admin/saas/[slug]/backups/page.tsx fa5f982a8331bf4ff999765de149ae077e3465a28474d546c208e0c6a6f2f6db
// input: apps/web/app/(main)/admin/saas/[slug]/page.tsx fa5f982a8331bf4ff999765de149ae077e3465a28474d546c208e0c6a6f2f6db
// input: apps/web/app/(main)/admin/saas/certificates/page.tsx e6a2cf0f9adf3b4a3cbe259fbd04bff12829f1cf531d30f214f0151b68b6de3c
// input: apps/web/app/(main)/admin/saas/metrics/page.tsx ecbd115d1955514dca5606f8c841f641391184c26798605592077e0df4cbd37f
// input: apps/web/app/(main)/admin/saas/page.tsx b23c10499d344284ebdc5482cf4faf094e32f07d05beeb7d6ef911ecdce1e210
// input: apps/web/app/(main)/admin/schedule/logs/page.tsx 920cfc373790d07abbb8da7697d7c432616fc27c8d51a6b6fa01e1133910d3d6
// input: apps/web/app/(main)/admin/schedule/page.tsx 22e2d457ff716a27fd0d2c4334380a7862a7cfa0df95705f2f43641f2b218dd8
// input: apps/web/app/(main)/admin/search-hot-words/page.tsx 54a926a84f393ea73e66e2723c04bd4ae7a8919bbfa6bca420daf55cbf768230
// input: apps/web/app/(main)/admin/security/anomalies/page.tsx 016ff2183db8a54104744713dc01b230eb0e610ac063f931eaa994ab56eac46b
// input: apps/web/app/(main)/admin/security/ip-reputation/page.tsx fde3f6e49ff629cdeb54d7e77407fdf686d3810c9cce30f3fe9c5185fcd1f3d1
// input: apps/web/app/(main)/admin/security/threat-dashboard/page.tsx 83d1a81b6cee5269d3cc2bff9689068230fa83e1dd6ec6936b50ae8f604e306e
// input: apps/web/app/(main)/admin/sensitive-word/page.tsx 010740a1cb32f2dba6548fe670040bbea05f2980f96da34454dce35394173d7c
// input: apps/web/app/(main)/admin/shop/withdrawals/page.tsx c5884779e100834f7cb311a75708b2c8f7e2796c35fa9750f8d9919d412e783f
// input: apps/web/app/(main)/admin/signin-rule/page.tsx e561bf7b3056e9c999c1fb9b5e5f5150a4028cac92fd2d08fafdf8edc5f2de2c
// input: apps/web/app/(main)/admin/site-map/page.tsx 626e7200ee24005a1dbc8a8833d51f8a074437c5e71dac8aad19ec29080717c7
// input: apps/web/app/(main)/admin/sms-receive/page.tsx 4c03029a58f60827a0b1adc1791e612ee661ec154ba9e662727c620c90a085b5
// input: apps/web/app/(main)/admin/sms/operations/page.tsx 92b943cc8da82fbcba47bb688f4b6f45c5528072bdf879b1f7b795f7d7aedde7
// input: apps/web/app/(main)/admin/sms/page.tsx f3abc97956740ae39969eebc5523ca8c9f0270d3d18ddf735c850f095ff9e29e
// input: apps/web/app/(main)/admin/social-insurance/page.tsx 1ce2009af7e956d0e2490f55c5aa19e8ee4e6cfcd5c5bb540f968935b9383a82
// input: apps/web/app/(main)/admin/statistics/page.tsx 20a1728bb0bb045e885c961f9e6659ed5c8dc3b4fff0f379df602e56c44f6b07
// input: apps/web/app/(main)/admin/system/login-logs/page.tsx 25ef2ecae82aa678996687d637d1c454d4c2f0820f5c4d17d831795672e96ffb
// input: apps/web/app/(main)/admin/system/operation-logs/page.tsx 6e69c0be23f68198dc3ad92bda1446e1b321e77351cf0c2f8693987d2965e450
// input: apps/web/app/(main)/admin/tags/page.tsx 1b8607c5b800a56e8be4f150fcef654f15e976058529486f46263c1439538f8a
// input: apps/web/app/(main)/admin/tax-session/page.tsx a937284f7f29ccc105b26c2ac6393415b431df9360b69a1a3825e6ab30468d4d
// input: apps/web/app/(main)/admin/tax/page.tsx 655dfc1148f8b601e60616eb8b79897d3f566e9caabeb7f3e26c8319f20ba73e
// input: apps/web/app/(main)/admin/theme/assets/page.tsx 361d6ebefe45fac8a1dcb962b070950464599fbaeb4d2a1c07bf4c228dd5bda7
// input: apps/web/app/(main)/admin/theme/colors/page.tsx e8c8b931e61e277c4ab669aa597c81d56ac61398e7bf8aec3e5383b52558886e
// input: apps/web/app/(main)/admin/theme/create/page.tsx 0a8a0fd3d5af141404802bac05dd19cab1ca53ee04094578ec9bad9e75182285
// input: apps/web/app/(main)/admin/theme/dark-mode/page.tsx dbaf8946b14f4c085f9d63016270521a1b5ab602d66906110f258dd74f333719
// input: apps/web/app/(main)/admin/theme/edit/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/admin/theme/export/page.tsx dc833763fccc7f66340317df7340a0bfec83043a67857667384b88e9d4e1412d
// input: apps/web/app/(main)/admin/theme/fonts/page.tsx bb7f2c7efb1484e1e79fb341b998b2036238c45fc8dd1f8a188adc9c750b52c0
// input: apps/web/app/(main)/admin/theme/page.tsx f7e534e75dbaca6ffaae2eb33f6ebbf346400db1f2ccea3e9d151ef79dd2e1e8
// input: apps/web/app/(main)/admin/theme/presets/page.tsx 11a738e373a6405e3b07a18292376fcba67db844b11479de0cb2509d1800f494
// input: apps/web/app/(main)/admin/ticket-reply/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/admin/ticket/page.tsx e8cdb0d04a4c83027178c2d090907576aa500a6a59316e7f9c0ebdb280582d17
// input: apps/web/app/(main)/admin/tool/gen/page.tsx bc40677a722a39d20f034e22da98bf888af5a49ef79e8eff997a0e7f3129fccd
// input: apps/web/app/(main)/admin/topup-config/page.tsx 17d57f65e228111b6b7876d1d329511180aa9cdd4a76d4bd605e8bfc8ec8955f
// input: apps/web/app/(main)/admin/unauthorized/page.tsx 4534bfa44f79ff8e2bf13b2a2ad26b24f0684283af672059d518f5eb21b3af42
// input: apps/web/app/(main)/admin/user-margin/page.tsx f8ba80c9b546b990f39c7e90d38e03416826aa5292d9ae80c3ccca497d30329f
// input: apps/web/app/(main)/admin/user-stat/page.tsx 35c67b606c584eda2df3214293728e50233b8f9fd471e113c7ad897304b253cc
// input: apps/web/app/(main)/admin/users/page.tsx 878c95299dd1e1d61e7843151ef1e031065011ffdec2a697de37adfb9e36057b
// input: apps/web/app/(main)/admin/video-logs/page.tsx eda2d8ec4cbf265ab0ef410cb8ce5c766d490f14b488be0471f95d84425c73f6
// input: apps/web/app/(main)/admin/vip-enterprise-leads/page.tsx c85ebf36c395da18a83b97a34074900d809bda20d613fa345324b77a388c953e
// input: apps/web/app/(main)/admin/vip-funnel/page.tsx ab6ee1314eb637fd39a03d5638e6724119485a173f169573f0d07ba6f6f4d8b9
// input: apps/web/app/(main)/admin/visit-tracking/page.tsx 05c43bfc56c0cb7cccc4f47beafe19925db118e68c31ddbf3e2e26446f6c0a28
// input: apps/web/app/(main)/admin/visit-trend/page.tsx 0fd69cea1c2bb1920317d0a81c21e5ff7e45a42b75ac2acde1d23cdaa36ab485
// input: apps/web/app/(main)/admin/wechat-hub/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/admin/workflows/page.tsx 6ace344b22825f4c8cbe3e23316016d111f0e023e46bb43f5e264b5a4f395f98
// input: apps/web/app/(main)/agent-canvas/page.tsx fa0fee8333bbd6d650a1a7f297700993d52a00930f509f5f40dc00c7b8579889
// input: apps/web/app/(main)/agent-kanban/page.tsx 407708aa64c2e3312a29b075597f5186a32517d3c250659b2a5c20e08839af12
// input: apps/web/app/(main)/agent-plan/page.tsx b9bfb43736fa7955ec0aef8ff68c5bf1122fd3eedbe520f3e5adac1361974473
// input: apps/web/app/(main)/agent-plan/progress/page.tsx 3e832c6e48431887cefa387d9b8e03f97cfcbc47a54ff1c41e14a419e132ca12
// input: apps/web/app/(main)/agent-runtime/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/agent-timeline/page.tsx d8194cefca0167897ed4207beb59b7bf3f3cc8d8e61da5ab91741cd2b20e0b31
// input: apps/web/app/(main)/agent-workbench/page.tsx adf9abe17c3ae2ed0d6d164358a768843c5fa09d84a5738a37ace0adb129faa7
// input: apps/web/app/(main)/agents/[id]/page.tsx 3be2488bcff14930e68424af1f674b5bf5de1f0550490d948646f47b267f3ef0
// input: apps/web/app/(main)/agents/categories/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/agents/categories/page.tsx e8892354c2a94e51205c6841d654f59c185a201655a080e6a328cefcc839cc85
// input: apps/web/app/(main)/agents/create/page.tsx d0a43b5557a48fbeb58d26258367aac9d24113b87d2404999f951a43ff62677b
// input: apps/web/app/(main)/agents/edit/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/agents/featured/page.tsx 08b9bf8a14c7bbeefa02d7cfab04da1714eb08a21fdbc72c68b42d920d37590d
// input: apps/web/app/(main)/agents/my/page.tsx 123357fdef1b778a64c81c2766eaf3b592a6674d5c3e46a1c61de2cc94792268
// input: apps/web/app/(main)/agents/page.tsx c532acb766e3f73ee259ed0cc79466a02cf65edcda1a435c9b7a08f239c5a0ae
// input: apps/web/app/(main)/agents/stats/page.tsx bb9a94fdba3928710145c0f55586a206fdd4018a85a796e0b6bb88cd384abb4b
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
// input: apps/web/app/(main)/assets/bank-cards/page.tsx 443d94d6b766045eb088bcc0787267850a3ff48009b2167fc34432d6fb1a445b
// input: apps/web/app/(main)/assets/page.tsx b1359d6ce2e1edf44373b1980786c52f5868894eabd5e29d9f9e4c1db680e127
// input: apps/web/app/(main)/assets/recharge/fail/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/assets/recharge/success/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/automations/page.tsx 970de4c3b18f01bbf5b094dd088cfc752470d6f888cd3bbefdb036a1eea41f25
// input: apps/web/app/(main)/available-channels/page.tsx d0f2f3006c18ddbf8bf97b97786b224e4c3135e7f33d9642a33df88d92c92eae
// input: apps/web/app/(main)/business-card/edit/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/business-card/favorites/page.tsx d938a5a377fc583a11faafd7995a4ee0f01a10b48b2f47e517b364a4dc860390
// input: apps/web/app/(main)/business-card/page.tsx 92c89c75136ee62b798815439e5cca7f4ed15644000baca7270b538dc432b3fe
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
// input: apps/web/app/(main)/checkin/page.tsx 35bdaf6c87424738ce65425509611df58011ace125a86855ac4f931de3128efb
// input: apps/web/app/(main)/cloud-run/page.tsx e6f22a953aae6ac6ad39b9df8b7d24e1d631936757e87e9e2c63808212c108cd
// input: apps/web/app/(main)/comments/page.tsx 4c93bdeeee37981b9aad31a97288677e0e3835ed89a0b355cae86fb11a5f298c
// input: apps/web/app/(main)/commission/plan/page.tsx 91a094177174a3a8d4550f1eb6c9cea609add0ad8e8c2a3791df7608f5430225
// input: apps/web/app/(main)/community/asks/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/community/asks/edit/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/community/asks/edit/page.tsx 626c0ebf0007631fbfccab47d23379fc96c3a64489ff11b849b94b45062ed95a
// input: apps/web/app/(main)/community/asks/page.tsx 762c4332e77433b028b7d2e76080954a92220b3106f15c7571cf9a54bcac2c99
// input: apps/web/app/(main)/community/circles/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/community/circles/page.tsx f3297133e6ab6cae2ee48f8d53615ec3ffdeb7ed0adbf29aba5ecc8e8ebfb724
// input: apps/web/app/(main)/community/circles/post/page.tsx 9cd8185c69f3110781396d50462e56e99bf3306c0fd38d06fd1305721b20ca74
// input: apps/web/app/(main)/community/page.tsx 9e6de61a0d986faf2d1a5622a6236c28d5241cd18358d75399be1519d0b2ec26
// input: apps/web/app/(main)/community/plaza/[id]/page.tsx 4d9de3e34ebb6f28f4534ed89467c390e6c6fefb108f506f6535495b19ac9d79
// input: apps/web/app/(main)/community/plaza/new/page.tsx 136ece2eea383cd0db082f019826d942924faebffefcc85d729deecfb2cf8c0a
// input: apps/web/app/(main)/community/plaza/page.tsx c3a4af22888597878533e24c3bda3e6bb6e146218ce42bb1e6c1ae627641a964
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
// input: apps/web/app/(main)/computer-use/page.tsx a9a1a4e858236827a6976b8896057f10ea8d1a14c3ee00d7d3e6bf68cf878a0f
// input: apps/web/app/(main)/connectors/page.tsx cab969d20b533dbc37a9c76c95487f92c42790f5ec3a8ac30190a20b5f6076e2
// input: apps/web/app/(main)/contact/page.tsx 42da1e8c2148abc7fabd90813a88bd6603eac068ae15207f095c499ac0ec31a4
// input: apps/web/app/(main)/context/compression/page.tsx 12d6617fac9bc25097854a68c6721e4352488940c67237f6a95355a350f220da
// input: apps/web/app/(main)/context/mentions/page.tsx 8a7484a69a100ef6181e7f11659210607355f7105c27a01f0ecbaa68a091bf41
// input: apps/web/app/(main)/context/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/context/visualization/page.tsx 2016fe2eb514a05f0f50dead78b50eb2e536fc6f2fff8a6f0a8e7c0addbcb4ff
// input: apps/web/app/(main)/dashboard/page.tsx 3473e999c0eb3d337d742daf22f07a6db13cda3c01b9b9a9c377791dfab99e30
// input: apps/web/app/(main)/deep-research/page.tsx 061e6f0298e996822b40e4d0e908ce634b25dd710c7b7db7325d8e2bb739dfc6
// input: apps/web/app/(main)/design/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/developer/api-docs/page.tsx 80c840f2f3fadc84f015f543a2ce6a9d53081714282164855139bd7091e56817
// input: apps/web/app/(main)/developer/billing/page.tsx fb95f407cb83036ed7aaed0003882745ceecde0f8eebaa68fbfc9c4320ca870b
// input: apps/web/app/(main)/developer/capabilities/page.tsx 8f2d5bdc44630d9aa212c59f9674d090243e062dfd77144693c591fd73190221
// input: apps/web/app/(main)/developer/conversations/page.tsx d5eb35cd9195a1393e465bf38efc36fca5b6ab2e0a6f9eb1825378a29432a6bd
// input: apps/web/app/(main)/developer/enterprise/page.tsx 11ed484f30352bfbcf8fa91580f417939ed8a943a0920a99dbe1a12bf7a65eb6
// input: apps/web/app/(main)/developer/error-codes/page.tsx a4e59d122938468daec2e14fa3a763313c0d51fe0262c28b01189e394fcc9c93
// input: apps/web/app/(main)/developer/ide/page.tsx 42c29f8d9fd8d46fec00270e1d6fbc4a7b7d6343c38b32df070b640bcb9fbe1a
// input: apps/web/app/(main)/developer/limits/page.tsx 0494d2bd94adcdd03d95e6c17716ce6b343d1a68977eb287f44ec018fa247b18
// input: apps/web/app/(main)/developer/logs/page.tsx e8ee7fb971aae278a3cabd827441270140b2960e70e85c5c6f0f9907f6fbd682
// input: apps/web/app/(main)/developer/notifications/page.tsx f3482ada12e85789edff59491e95ed76f1ad681f69cc10d01350fc306077e47f
// input: apps/web/app/(main)/developer/page.tsx 5847ca145f7f754ff03f4ebcfe0c03c9d6817d413784a34b89cbcb642295496e
// input: apps/web/app/(main)/developer/relay/benefits/page.tsx a3b7c42968f2ebe785889fa88c4f1e28a03b2dfcfee41315739870a95ae47222
// input: apps/web/app/(main)/developer/relay/keys/page.tsx df406fa942be96ac035d3a7e2d99fde3f489a3e9eaa528d237b7ec957add851a
// input: apps/web/app/(main)/developer/relay/page.tsx e9083d6d6bf59c37d717859b70f95f2c888094c6cbd9ba4c46dd8142f7cf6417
// input: apps/web/app/(main)/developer/relay/usage/page.tsx a3feba28b60c1e5f80ea4b6e58d752bb74a47eb06046967e10caee50d38b00dd
// input: apps/web/app/(main)/developer/sandbox/page.tsx 868fc6e7126974cea8f2c54950ba24cce7a4b37afcfe32afbda9d57d22af2357
// input: apps/web/app/(main)/developer/settings/page.tsx 9b074310e498749b277185c025381cf4f9ca48811a0acb7aba628ab19e673aad
// input: apps/web/app/(main)/developer/team/page.tsx d4a9144632c36bfebbaa44e030719062c393a46344f0d539c4034106e949353c
// input: apps/web/app/(main)/developer/versions/page.tsx 569c3b7482996459ff8a8b010a64f6b19490c2b64615b611184a95745ca08bc0
// input: apps/web/app/(main)/developer/webhooks/page.tsx 77fd472c1367fd7059b1eb21f51bdabd9949d7ef6cb30ecb9a23b395a0244bc6
// input: apps/web/app/(main)/developers/page.tsx 910d713d01c9003a601923727cbb3524fe7f344276d7b4f61615d4f921873cca
// input: apps/web/app/(main)/distribution/commission/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/distribution/company/page.tsx 5f3136c45efb69d05fa7761461d6d99d388953cda56c0e1e32195d7ca9927238
// input: apps/web/app/(main)/distribution/orders/page.tsx 23be70f867c462bfa9084fe0cf63dd00836471e297c70f64bebf48e0fe2110ed
// input: apps/web/app/(main)/distribution/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/distribution/referrer/page.tsx fc0e3c7e5c635ede6aad04cd11731949f84e1e617e0da8b5c8efe6badc19b181
// input: apps/web/app/(main)/distribution/team/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/distribution/team/page.tsx 261fbeeb15e2a8b18d20bf6a26688f03d0b5cb000881d1066a9ebff36321c997
// input: apps/web/app/(main)/docs/[slug]/page.tsx d9e39fe33ef0fb967b1a6d248330be44f86ef1f4383ea8eeff3e6596d4f58284
// input: apps/web/app/(main)/docs/agent/page.tsx 1ece9073b857251fc2e4752069819d85c5150587f35e0c60f326bab6b52939e3
// input: apps/web/app/(main)/docs/api/page.tsx 416cb252b8f576936ddc702601c0e9d512401fe44b4396d6c6ac21167869b81b
// input: apps/web/app/(main)/docs/manual/account/page.tsx 93f96cc136663315dc0df2910c51fceb6c91865f6b9e68a6a51cfcc7370e6694
// input: apps/web/app/(main)/docs/manual/agent/page.tsx 0b6f8ac3f3d4bfdae3783f25ce09a8acedcfb6f03b75036bb329c6610479e5b2
// input: apps/web/app/(main)/docs/manual/ai-chat/page.tsx 43eb360bce1484c8430e9424992da93c589e3a07fdbad520497d42babcb6f618
// input: apps/web/app/(main)/docs/manual/billing/page.tsx b66f73d447851a7e208bfcdaa62a4a9c36a4483eea1176c8e195bfe6860b6e6a
// input: apps/web/app/(main)/docs/manual/developer-access/page.tsx 9e6f51c3e2d43696a3f96c8656a0f21d40ad7fbbbad0d3774921d1a15b83ad43
// input: apps/web/app/(main)/docs/manual/faq/page.tsx 966e5e697624f59f39470cc08198a7e48ea906591cd273b3c3428c4d65dc956f
// input: apps/web/app/(main)/docs/manual/getting-started/page.tsx 3a929853442b78a2146b4afdcac7f407d651c17981b3245691b83cf9f57a14ab
// input: apps/web/app/(main)/docs/manual/knowledge-base/page.tsx c1c486035bcf3cfbd69caee6194c1c1138161a39f6f2dd344474df33118c3411
// input: apps/web/app/(main)/docs/manual/page.tsx eaf030e4119d394cd755a8b6ea7f17e89dd99f98927a7d70c61404e64cd92488
// input: apps/web/app/(main)/docs/mcp/page.tsx de6d46bb42393dcf5d4fbe2504210bf2f763e326efadc3eea732f663e50c84f8
// input: apps/web/app/(main)/docs/models/page.tsx da4d4ecb8e0700f7011ded95a57edc39cd6df40a100d2188d8f2abbb8c0358c8
// input: apps/web/app/(main)/docs/page.tsx 3d64cafa4d3182a0b8d06bd49ace5f8a222a17dcd185c59993c333c2b1da33b4
// input: apps/web/app/(main)/docs/quickstart/page.tsx d50210acb0d4d0c4c56791b4da8270f9290a9677a1e701ad6aee0ab270822135
// input: apps/web/app/(main)/docs/rag/page.tsx 61974ae19ba4664fc094bba9c4bbc8e73c541d9aebe2019951101fc154f8ff2b
// input: apps/web/app/(main)/docs/self-host/page.tsx 6cb91c2ef153eb07865b6e02371a6c7d486af84a5987b5bc486ff1d62042e3dd
// input: apps/web/app/(main)/docs/team/page.tsx 7a2fbd783373cbac693a0ab2440e75249155071db4560af44eb0ddfa8371c1b7
// input: apps/web/app/(main)/docs/workflow/page.tsx 2c6759641eb0999d18d7a89dac2c7f33feca3eca82ff456e45726547ad7e93e7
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
// input: apps/web/app/(main)/edu-ai/policy/page.tsx 2c2507bff1cf070f2b6553efa05e1e6fc1d58a4e5d4f31d5a608954ff6713a9e
// input: apps/web/app/(main)/edu-ai/tbox/page.tsx 37a2cdac262eb55dbcffdb05a950422e3b402e32705429d7beaa37e5965dbac3
// input: apps/web/app/(main)/edu-ai/video-compose/page.tsx beafed53380455a09b6f235aaf4f4a48b31f7403703d4915b1ecb1860f188c7d
// input: apps/web/app/(main)/edu-ai/voice/page.tsx 91c5c037bc5e50920017ac5c6d78efbf5d2f5d6bfb1a9f9a3012c2bb86f1e64a
// input: apps/web/app/(main)/edu/attendance/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/courses/[id]/learn/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/edu/edu-management/attendance/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/enrollment/page.tsx 8567c9ef210e6dd75c4c723ab571d57e136b91fc505c15045e2661ef3b0c69c3
// input: apps/web/app/(main)/edu/edu-management/finance/page.tsx 60ede0b43533055434dd602f65004984fbf4ed9a375a656e6cddfa958f952f52
// input: apps/web/app/(main)/edu/edu-management/grades/page.tsx 61105889a152f9face06910aeb61dbbf8c75273b805d0be0d8b2284860509d7b
// input: apps/web/app/(main)/edu/edu-management/grades/trend/[studentId]/page.tsx c3ee9b429ddb39705c8758d8fa9055f544d881ffb04ceb18cb7e6ccc6389f227
// input: apps/web/app/(main)/edu/edu-management/history/page.tsx 0615ad92f5fa626e7adc275e8cf18e2df4e17609f5158fd1967a3b91a656b29b
// input: apps/web/app/(main)/edu/edu-management/homework/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/meal/page.tsx f83de6a725115b240f8507d8b3d378e8ddec3aaadcdfd3ff9fba02eea9d1660c
// input: apps/web/app/(main)/edu/edu-management/procurement/page.tsx 41e741db565702650780fbfbba34ee1b4e22e5fbe5cb12ad2971bb62137df4df
// input: apps/web/app/(main)/edu/edu-management/schedule/page.tsx 9c0b61ab6bccbd4502ab0f5d93d7273862b976015ae657274e923eb971a1b4b3
// input: apps/web/app/(main)/edu/edu-management/scheduling/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/study-plan/page.tsx a694a3bcf917afe21dab9bf015fcc45374464695a31d9812080d144a00503899
// input: apps/web/app/(main)/edu/parent/bind/page.tsx 329882993f09cd5b32c11993580485c6b1a5b28dbc95dabd6d63774b8bc49f2d
// input: apps/web/app/(main)/edu/parent/page.tsx 050eebc87d370ee3d123cb2fd70a89fe179872c82e8c19dc5f5991daf4ff8020
// input: apps/web/app/(main)/edu/progress/page.tsx d34acd6f19f3f58b0d3e49fcbdc4f978608a111dea802f121cf327a810380e83
// input: apps/web/app/(main)/edu/qa/page.tsx 0e688848bfced3f225f2941119aa71f56a02288c69df85cc091a47c740fbb0e2
// input: apps/web/app/(main)/edu/schedule/page.tsx cd73bb1ead0d5ae6ddadecdb00995aae82384bd1a5a29daaefb17b96ac60778b
// input: apps/web/app/(main)/edu/shop/page.tsx 9a2c3eced735f169f93859b3e96ad08d2be875d0ed5e243a413fa3b2bfb4d72b
// input: apps/web/app/(main)/en/use-cases/ai-design/page.tsx ee9a755b291d34167d0c3ac7542ac4221c2d84de361c46a25c6aa4e31697f4ef
// input: apps/web/app/(main)/en/use-cases/ai-edu/page.tsx cb3d456d3e9bedd9fd6ae86535c6501570998cf1bc725161d3361bc9918384f7
// input: apps/web/app/(main)/en/use-cases/ai-marketing/page.tsx 64e693d58440baa55993244092816a1832aafb487f1218c127abf392c32e4dd3
// input: apps/web/app/(main)/en/use-cases/ai-research/page.tsx d2ab98a2d227fe0aa422fd9efc8bb3c3427116e910ce3bbdbeb3c2fd0d9cfaa4
// input: apps/web/app/(main)/en/use-cases/ai-translation/page.tsx 80139172de71e9d3a2e4affdaf178ef360e84c91e58f6c8ef8a09d1acf77a870
// input: apps/web/app/(main)/enterprise/inquiry/page.tsx ef93e43aaa2f0690b23ff61610ffad21a45dd78e364fdc609f51c67c15f91dfd
// input: apps/web/app/(main)/enterprise/page.tsx 762e591ed44e934af31884795da51764bdc56f32ede16ecdeecda1d3a654bcaa
// input: apps/web/app/(main)/exam/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/exam/[id]/result/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/exam/page.tsx ffdc3bf7b069a171d8fbfaea4e9ec4c97eea1d949db52d742503aa40d73dca14
// input: apps/web/app/(main)/exam/wrong-questions/page.tsx ec9d587696fd2890bb6ea9e16f76de9a7f6df000d639db3bab9930c565f588b8
// input: apps/web/app/(main)/faq/page.tsx d0c798c5b14112f5bbc7a74924dcfca645f05b846cba912b1172a0cfdb5b3708
// input: apps/web/app/(main)/favorites/page.tsx ae1724b428f246be50c69074683e590fc0c2ee326eeb9ce326898b33d0110d29
// input: apps/web/app/(main)/feature-center/agents/page.tsx 2bc49de15b41a0f4dbcf64aa0a7985df1fdd261b17481486a1053fa928c93fa0
// input: apps/web/app/(main)/feature-center/apis/page.tsx 24981d0c39572a31a930fea01a8efa5d256affc290e175c7e8de37b7bb83f207
// input: apps/web/app/(main)/feature-center/documents/page.tsx 55fd2616a9a4cf9b508604f62808c518478fd7f2342471b05d5e6b6fb0848e1f
// input: apps/web/app/(main)/feature-center/models/page.tsx 6420d408a7d08c9d3161aee8e620244920bcef6541bb87e1e66127988548e4eb
// input: apps/web/app/(main)/feature-center/page.tsx bd75c2fbfbf8550618be341c09c908ff02f22ac68102527fb912d60fff739337
// input: apps/web/app/(main)/feature-center/sdks/page.tsx 80a7e31acf24e438d7b2e647e9a0cec96e46cafc47b48e894e95d403cec87f43
// input: apps/web/app/(main)/feedback/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/feedback/page.tsx 8654e8735d1ab3b816667fdc4499ea0cc3fe2073f951d7cf94ea2a5355faba88
// input: apps/web/app/(main)/figma-import/page.tsx c6acc99593987f512b8a53293a05d5f9ac68d6b3d9a3108b0d108da2ce651548
// input: apps/web/app/(main)/finance-accounting/page.tsx 2c81ab2ef21e4dc0c4b49b0cd665c1d843a58a1dcd59638cc4b2b4d4f90c1c22
// input: apps/web/app/(main)/finance-ai/page.tsx 26c39bd33f249bdd6e27c8006df266343d7f40277116d2d271a84d39dd06aa92
// input: apps/web/app/(main)/following/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/forge/page.tsx cabab74b327f6084a916359c85a57753892ca7cc43888ceb5d91e03872508c85
// input: apps/web/app/(main)/free-ai/page.tsx de2907f2cfaad64da303f1ecca412a2f86dfd7a5674192004a0c26490cc13ffa
// input: apps/web/app/(main)/fund-data/page.tsx 818263273fdf4cee2a3f84b6c612f5f5f41f883719a796e019bf3cb756558369
// input: apps/web/app/(main)/groups/page.tsx 79abc2eaf0ac6e7cb623edc7b2c5a9a99eeea188a45e05fd8abbcc570a334cf9
// input: apps/web/app/(main)/help/[slug]/page.tsx fa5f982a8331bf4ff999765de149ae077e3465a28474d546c208e0c6a6f2f6db
// input: apps/web/app/(main)/help/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/hooks/page.tsx 7dec5e5a942f0f578e872e65a0221ad9c22343abc54e64744c2fcba47168961e
// input: apps/web/app/(main)/hr/my-attendance/page.tsx 3c0ca2578e1f01bf7347eca9da1867bfc24032d1e41ebec42e81d3a2a3c9223f
// input: apps/web/app/(main)/hr/my-expense/page.tsx c6f0b2acedc04a788d57fe4cc6332d22062c644a9637f83e36bc89f34723a508
// input: apps/web/app/(main)/hr/my-leave/page.tsx 1f9516f89bbb416710724749b4e98d3aa1b5c7b0a1569438f20fefb320bf167e
// input: apps/web/app/(main)/hr/my-payroll/page.tsx efbfde1e707a5eb1816a9a35e66045f68fd39de07250ada7ccc2f8a02220f78b
// input: apps/web/app/(main)/hr/my-perf/page.tsx 3dd8808bf44da00c7332a8a074fa455d2e2538278b95a2fc939b457622338fcb
// input: apps/web/app/(main)/hr/my-training/page.tsx 646af04fba6f231e6d6e2a9f6b9b393226b6d20bd210acbc30b8f24c781789c5
// input: apps/web/app/(main)/image-gen/favorites/page.tsx ee4a994cf9af487cffd6dc2d14dc650950b647842d6820752a5d2827662d69d6
// input: apps/web/app/(main)/image-gen/gallery/page.tsx 57659c240c988a28fef99629d03179d5c62f71706dea6600d9d595fbb85e5d96
// input: apps/web/app/(main)/image-gen/history/page.tsx b511df325671b466cf2efdd91ac4a6e8bacbc76b7b30f39be4eafd84d8d9a76a
// input: apps/web/app/(main)/image-gen/page.tsx 50871b96c27c2c0085eb8257a8e14d4100c64db04572d4b79a2087db8317e50b
// input: apps/web/app/(main)/image-gen/templates/page.tsx 60a106a9c8b8cea534901c46f0d970c7eb90416a70043ed5d05ef15ce6814dea
// input: apps/web/app/(main)/invitations/page.tsx e37d0a9d9191042a16ce4f03abe48077cc04a4cb96e6543554d347cd44d5c3d8
// input: apps/web/app/(main)/ja/use-cases/ai-design/page.tsx 4fb48c644d7e7d0c4dd103d40668d2f53bb861fb0b0f0d4d3b7887021e360404
// input: apps/web/app/(main)/ja/use-cases/ai-edu/page.tsx 48973889450ec3cefff1a6253b7348e6da76429f68c2c4b77b13b2fab6f924d0
// input: apps/web/app/(main)/ja/use-cases/ai-marketing/page.tsx 57868d43f15a31640812895de39d376c5f47c47a293fb81f697c58351e4844ea
// input: apps/web/app/(main)/ja/use-cases/ai-research/page.tsx 96182d3f7c300805f8e546f378a7cdf85df7ccd532a3988bf5dc0b590e772eff
// input: apps/web/app/(main)/ja/use-cases/ai-translation/page.tsx f03c4e7e2782a2b8061ae7641bbb35477642d9987a45479966fa4c80f48008f3
// input: apps/web/app/(main)/knowledge-base/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/knowledge-base/edit/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/knowledge-base/edit/page.tsx f88ede4d2a47b74b8dbbf5fd967db3608db93c46cbc62282030a4d0cba665ad4
// input: apps/web/app/(main)/knowledge-base/page.tsx 2efe5d90cac0ed09500c13d351c083133cca68f1d48ddf0817c48975269267eb
// input: apps/web/app/(main)/knowledge-base/search/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/knowledge-cards/page.tsx 717e3f4c04107cf42c29b2a9799f1ec733c78dd5ba493b1b3c6bea2c9bf4659d
// input: apps/web/app/(main)/knowledge-graph/page.tsx c773f8848eb6f9b1781994e063f24f695fd95f794c7a302b08872578006ab6e6
// input: apps/web/app/(main)/knowledge-planet/page.tsx b08088255da8d59c8302d257d3368f14248c8557049d0fafd9b12bb2f2581539
// input: apps/web/app/(main)/knowledge-rag/[id]/chunks/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/knowledge-rag/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/knowledge-rag/manage/page.tsx 912da9f182a3c07d135437c0dae2d29125dfb3915cd616040270ba783d9e64b4
// input: apps/web/app/(main)/knowledge-rag/page.tsx 66161dd2f026d3554964046949aeed28e1bdf769b722a02fd76ea1babf6ffa5e
// input: apps/web/app/(main)/ko/use-cases/ai-design/page.tsx ab06a24231e18828acc057058ea76111e32b7981e5034af9cab6fb15693ac796
// input: apps/web/app/(main)/ko/use-cases/ai-edu/page.tsx a6e9ccd446dbdad7b92245ee3e56ab595e4c06c2c4b29fe47c0bc0327f3b428a
// input: apps/web/app/(main)/ko/use-cases/ai-marketing/page.tsx 27460228ff3f322a93fa4c769983368d2d7083b8a836e74fe03d05b85dc7b6db
// input: apps/web/app/(main)/ko/use-cases/ai-research/page.tsx 9823f16492d0de5e6fc0fc1e3e10da0ca1e437a5882eac073c6b60a4b166e3d5
// input: apps/web/app/(main)/ko/use-cases/ai-translation/page.tsx 0ae142351b1d6849a170e2f07bb8ada0b96f508859c908bd181f553b3d69117b
// input: apps/web/app/(main)/learn/[id]/homework/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/learn/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/learn/[id]/rate/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/learn/buyconfirm/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/learn/page.tsx 93f7f19a88c652334e3d5fe0b7b27befd207e8e4e2921f7325b7ad4075bd01a0
// input: apps/web/app/(main)/learn/payment/confirm/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/learn/review/page.tsx 1ff2d74b1617db34536dd1c87675f7fe0ec36744508ecbfbbb50641a522a38eb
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
// input: apps/web/app/(main)/master/approvals/page.tsx a6b528253e38766741e0e7f845b9c9222a865721c6ae422eb4ecd9d42158aba0
// input: apps/web/app/(main)/master/page.tsx 2e7ae36003eea3d084dc924a5104c723966aa73c4af1b0698441b095291e8316
// input: apps/web/app/(main)/mcp-projects/page.tsx f2cd5f3239e75cdcec30d82b071bf974981d2b8044506c567ceee8e4ee36196b
// input: apps/web/app/(main)/mcp-store/page.tsx 887938dd46339439d3084fb15846b7175681d22b5615bc3767a2c6c211562ae4
// input: apps/web/app/(main)/media-tasks/page.tsx 28e40a1413f1ce732a333daa843e4fa36ce909919fe0fa4d28901eeaf5a52b61
// input: apps/web/app/(main)/member/addresses/page.tsx f2615c86c3099f029ef4a6aaca9b309d4027a05fa7db0e7e7d22f2cb5b411fcd
// input: apps/web/app/(main)/member/coupons/page.tsx ed3ef371cc19a25cb52dc2c0811579e7a8f59d16b35dd2c13ec4beaf7b4c95ea
// input: apps/web/app/(main)/member/exam/record/page.tsx 2d00085bd4634d8bbe10cf44ba82e9e6cb76e04bb49c75742ba311bf96a3aceb
// input: apps/web/app/(main)/member/exam/sign-up/page.tsx e55ed54c5c3f1726dd2ed6aa64ce11a9cba39115c4cf38194b68c7cf24bc63fe
// input: apps/web/app/(main)/member/history/page.tsx 6103533a6a6765da2b91318111eb4b10f254cbfa76cae25c3573697e53e5dafe
// input: apps/web/app/(main)/members/page.tsx 6dc81c679a61c344d8cf456c62c55aaec0c37b7ffde5f90675cfc4828a8e24ea
// input: apps/web/app/(main)/memory/[id]/page.tsx 3be2488bcff14930e68424af1f674b5bf5de1f0550490d948646f47b267f3ef0
// input: apps/web/app/(main)/memory/new/page.tsx 6dad5093855c728f8bf8504d2fb6f95df2826beeaa9bc543446c1f54a2485949
// input: apps/web/app/(main)/memory/page.tsx e76e5d4e2b8a6bdbe996e912eb4e68a96b95ab17bc9f429cfbe895a0d1ddef04
// input: apps/web/app/(main)/memory/scope/[scope]/page.tsx ddfb4ffafaecd4f90b93991038486ebc6530f41162d926752f1737ec639943fd
// input: apps/web/app/(main)/mobile-dashboard/page.tsx f842ccb24512e07fcec014c94c08af18d0eeb34b699579956b0202688479c55d
// input: apps/web/app/(main)/models-pricing/page.tsx 7bfedb93e3f97f73026fb23da0e4eac53fed9c6d1065c1bf2c70c5adcd7101d4
// input: apps/web/app/(main)/models/channels/page.tsx d6a8877ae37a25cb050d52c6d9d9a0dab5edb3d02d8ebcb03792b3e17fc45e3c
// input: apps/web/app/(main)/models/contact/page.tsx a9de0ff3d0758f63abbaafdb2dc69b8dc8215567c375b35ed4f0447e22933e60
// input: apps/web/app/(main)/models/eval/page.tsx 7844032360c23041ef012b79aa134910828e3c52bd0175ca61a5bb16827e6d29
// input: apps/web/app/(main)/models/openclaw/page.tsx 407e8022ea8451aa5b655571bc103b72c2d54ab1eb238e4be9e1cad20e24ce96
// input: apps/web/app/(main)/models/page.tsx e6362de5fc914ccc45c57ab54e5160e26e85a9b6a704658e62ed62a9250461df
// input: apps/web/app/(main)/models/prompts/page.tsx e510e0cce2b192b6501c4eda7d50c7e3dbced10cc3b065f6c7582d9c9f6ea3b5
// input: apps/web/app/(main)/models/trajectory/page.tsx 060fa005ca116bb2e469dd57c58fd635b3961bcb6128edf86ba52caf84680e03
// input: apps/web/app/(main)/models/usage/page.tsx aa7d9f2151c4cf1eeb1f5f6f6742f95c93987ddc79aa4c2baea3de10f9b9ffbb
// input: apps/web/app/(main)/news/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/news/ai-news/page.tsx 19517608e07a77282712b9931fee1f95fd64ae277574c629680fde3b9d19595d
// input: apps/web/app/(main)/news/ai-world/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/news/ai-world/create/page.tsx 3fceb25854b410753b70aa2cbb0bf6ceee97f7d176e7a26a9aad3329b560e6c0
// input: apps/web/app/(main)/news/ai-world/edit/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/news/ai-world/favorites/page.tsx 00b9d4a19df817fc9a6a8c13e1e9afa0f85189a6cd6cb29b02a62b9e2f5109ee
// input: apps/web/app/(main)/news/ai-world/page.tsx 5306c073a75b1bd80733136ec6f3eebfd077aa8597582f2b39ef96237637d17a
// input: apps/web/app/(main)/news/ai-world/share/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/news/announcements/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/news/announcements/page.tsx a4ecff96eaaa0e19e160da211f1030db0f6e385ac5c65eebd4b8626601336860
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
// input: apps/web/app/(main)/oauth/my-authorized/page.tsx 1025628e21432359f39f55b1b89f1d0f3bc4e40bcec4f209d4158c3e8f9fe9cd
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
// input: apps/web/app/(main)/publish/accounts/page.tsx b088725efa688bee5c7eb56a6a316feb6451b62d993c9726c6484c744557436e
// input: apps/web/app/(main)/publish/ai-draft/page.tsx 3573a4f546405c6c855b28c7b8f673c82e0092bc46df3556941924be5201c794
// input: apps/web/app/(main)/publish/analytics/page.tsx e78d885d16afc029c03d7c5e81dcbacef33616707643f8bee542cda46afe12cc
// input: apps/web/app/(main)/publish/calendar/page.tsx 35b626d295fdf43adbe281947a7184315bcda94a00fb912e9e300e193d505f89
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
// input: apps/web/app/(main)/refund/page.tsx 91eddc19c6dc0777ff8186f92186cfcbf4207dee81b76f09bc45cbcad89a9708
// input: apps/web/app/(main)/registry/page.tsx e8049c8dcd7cd5136268f7b267ed8d416964f7a6d0200486451a5b85d2ba250d
// input: apps/web/app/(main)/remote-terminal/page.tsx ee8094697ac3ce3cad15d3eb5341396b30ad5ac71bd7b1018d016894307666c3
// input: apps/web/app/(main)/remote/page.tsx 1e99ff5d2d0e4db3ea7ee6c6167ce16fadc48760b67e8bb96a16eea156823e04
// input: apps/web/app/(main)/repo-wiki/page.tsx c2e75e4d57d31b73ae96e2c0530f652b3e0e412541a1fb121e46729a3d8220be
// input: apps/web/app/(main)/resources/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/resources/affiliates/page.tsx 328a1d143d0a5cfb197748ca15940ceac786a31ad6d511f0bac8caf1ba7cfd3e
// input: apps/web/app/(main)/resources/edit/page.tsx 3712095d099cd03d1b2f2853347769b6aa1f615be95c04f3fdfa1914da8d5b59
// input: apps/web/app/(main)/resources/page.tsx e9d7fd04a7c415acb077f577ce99e55c53b3401ca375bd192d71f08760ccd45e
// input: apps/web/app/(main)/rules/page.tsx e8e317da7b0d071e47801e93643768ce86ada82117db965915294c3ce60bee41
// input: apps/web/app/(main)/s/[code]/[[...pagePath]]/page.tsx f2faa58dee17e642711bc6a249c8d6e7e8f6b5bd497ed8798a2b6cf71e39c0e7
// input: apps/web/app/(main)/sag2/page.tsx 47443f3ded2516cda882b645c5a21d657279a29f029ee8a4fa283ce6ebd21628
// input: apps/web/app/(main)/schedule/page.tsx f0a54e6fd35ef2d4606bc2f958b97314badfef916a52d92d23411c226d4769b7
// input: apps/web/app/(main)/search/history/page.tsx 3da02b92eb787f5d901079a1bbff2768a99941e6f7313baf0571529ebfdd7f29
// input: apps/web/app/(main)/search/page.tsx 4d23bf311085491d8cb08b45dc7e664881e0f2c4c220f1386f45d1a0ab886c7a
// input: apps/web/app/(main)/self-media/koubo/page.tsx 15690a67fd304c19e37c240a222924c9913a135b7f0fdf7a1d3abc4c41db6f7b
// input: apps/web/app/(main)/self-media/wechat/page.tsx ff0c7a2a7d4814eb585b5e80372c4b65019c44a3576c0a423315e8bd6f1c53cf
// input: apps/web/app/(main)/services/page.tsx b54ca5c46d6700ea0fd78c5cac5efde5d04098a2be51feba7d745667d6dc7c8b
// input: apps/web/app/(main)/settings/account-deletion/page.tsx 1c22ac1376342b05994001c1bb353d92cc42817d6b770b159acef3faa183ed82
// input: apps/web/app/(main)/settings/agent-security/page.tsx 05f814b69e0997b6fd53e7a9a6417dfb6c619c13d1fd68eeca2fc33481978db9
// input: apps/web/app/(main)/settings/api-keys/page.tsx a7dbc19c182b692c6afb78b272e168cb450c2233399d9683c5ad41765202f727
// input: apps/web/app/(main)/settings/authorizations/page.tsx a39205abed67cf12a9b622731c6dca4f102a4f6543d9fe26f24b202656f2c7bf
// input: apps/web/app/(main)/settings/billing/page.tsx 2c63a9896bd556cd37c533235a78065e04d7e2bf8322f662b620873400cb33d2
// input: apps/web/app/(main)/settings/connected-accounts/page.tsx dd39d39dc98b78816ff02690568a79f71dd4c80d5c59f5077ab6505d8c84b356
// input: apps/web/app/(main)/settings/data-export/page.tsx c63966d5a5472ca640c08fbb4fdb3f3a32a80fec7c23cfda4e2c7d1f47f26a44
// input: apps/web/app/(main)/settings/data-rights/page.tsx 7a9d6be461b3b548185b4076ee13bc639a12936881cf53723cbb725bbb10a429
// input: apps/web/app/(main)/settings/devices/page.tsx 1206a7074194088df1d3cc36e4c87d357efd74670b2a5add878cda1c7fee7893
// input: apps/web/app/(main)/settings/gateway/page.tsx b48c4ed6f100e0e6b85551c8b5006bacdb7c5181b0332fe9ca72de3c6f1f524f
// input: apps/web/app/(main)/settings/icp-record/page.tsx 6524629dc5a9d07d534922c7c447a7ad8e5f18f3fcb2540fe5a81bc69c287d4e
// input: apps/web/app/(main)/settings/import/page.tsx 62b119067133150e5b42fa270e63c14bc0e94b65631c99c9cf30134c804b027d
// input: apps/web/app/(main)/settings/llm/page.tsx 33971a847f01d8bdf10692af698fe91335feac6e9ed338a50d259cc3d29ace13
// input: apps/web/app/(main)/settings/login-security/page.tsx cc16cef39690555996fd383b273bdc64327c451e9bc9674be09fde399f62bd34
// input: apps/web/app/(main)/settings/model-record/page.tsx 488b25e709273e8adaafb8b163a3871bfd8748ebf343a2b2b30c89a8a5d7156e
// input: apps/web/app/(main)/settings/notifications/page.tsx 8cd79a473d89fa75ce4d09046ef082b92cc40b7640f41504ca1f3611cfec3cbb
// input: apps/web/app/(main)/settings/page.tsx ae53e06606812a78bd23b92aca1645875f05eee03158df5b650064eb48f2580a
// input: apps/web/app/(main)/settings/preferences/page.tsx 53752b98b2fe951040aa5f594b89062db89d7cba834b9485118c93c55d5676a8
// input: apps/web/app/(main)/settings/privacy/page.tsx 1d57451780c3c768332149d52d3c0772f294e5d26c238393748172b487ab36d3
// input: apps/web/app/(main)/settings/security-log/page.tsx 7720ba35b3b17e7dfa87f4819dc7a07340862c44642cc22ec36fdc73593526f4
// input: apps/web/app/(main)/settings/tenant-apps/page.tsx 805d7fa445e38b1d33e20a74977a04375a44e7b12580700d6bf8dfae742ece81
// input: apps/web/app/(main)/skills/market/earnings/page.tsx e27f665ffb356467965862332b5228d2d047391b95c244ab1a2d20a1a119b2d5
// input: apps/web/app/(main)/skills/market/page.tsx e9ff3876d98ed7f90a8c487100318344544ba9b5649ada698e835f9b32fa461c
// input: apps/web/app/(main)/skills/market/purchases/page.tsx 0c9f015dac30bdd15fe9140c9452667e34d4e12c05b6933045a85b6ec6885b92
// input: apps/web/app/(main)/spec/[id]/page.tsx 3be2488bcff14930e68424af1f674b5bf5de1f0550490d948646f47b267f3ef0
// input: apps/web/app/(main)/spec/generate/page.tsx 9754d641a14004f18e531dea4f1a06313c3adecbe6ab53685ccbe677f54c4ff2
// input: apps/web/app/(main)/spec/page.tsx 368171f9d49a73e7cb351cf9c9aa6037919bdd4e82829de770546fdfa7d8caed
// input: apps/web/app/(main)/spec/templates/page.tsx 2603a1d6f36ad74ed093c4b43c87e2a16d7e23360814685c9f49d5c50dd73421
// input: apps/web/app/(main)/sponsor/page.tsx 68880f94f6ba6021dd6f4353d3fd40a8b20ed6a6fa2dd24738f63b42aa01a3cd
// input: apps/web/app/(main)/stock/page.tsx 4d424e9c32bcd3c522ddf2f0798388f86254c8488bf72f124436589db60ca8a5
// input: apps/web/app/(main)/student/certificates/page.tsx 4da51edff23f399f4ca3daf054984bb9b4927cd2f089ebb44f04493bf3ce90a5
// input: apps/web/app/(main)/student/my-articles/page.tsx 12aff0a0122dfdb20dcacd3eb2ed94701f5f383bdd22d0a7f1c855ef1ff0f9f7
// input: apps/web/app/(main)/student/my-asks/page.tsx 20e35de85e42b9096c2d9963e5aad6bc05fc7b9449359db12a15c516fedd11c6
// input: apps/web/app/(main)/student/my-circles/page.tsx 113e87e90f776e193d1419eee34ddd67f3711c2758d69a435f5defe8118ab8ed
// input: apps/web/app/(main)/student/my-lessons/page.tsx 0f2f316b0d592760ded93c7f3d089972bb360b3b7754857d6c6ad950e8f180ff
// input: apps/web/app/(main)/student/my-resources/page.tsx 5e4db8b35a8c6041613471c4b7939c6148a04a021c27fcb721f576d4aa28cb6c
// input: apps/web/app/(main)/student/notes/page.tsx c14248916ddbc16ca814206311d5f7d187f6b612b90648601ee06e05b261cdef
// input: apps/web/app/(main)/student/offline-records/page.tsx b50d9eea6b2035000949eafcb42277180b0b96052725e8eb76a3e7a5cb065b98
// input: apps/web/app/(main)/student/page.tsx ddf93861c5043eb442931cf658862bc7e71bae1cfa006e7eb6e17dcf731bdb6d
// input: apps/web/app/(main)/student/papers/page.tsx c558acd229fa600ef140390c5fc9dc2d8fe2dedb0e0f7327483bc0dfafa51783
// input: apps/web/app/(main)/subagents/detail/page.tsx 984254f7629aa023a7c03c41296bd1170dd8a986e7d14635b8beb70d4b844a35
// input: apps/web/app/(main)/subagents/dispatch/page.tsx f859d64175f1993f9683305567ef22b0c316800ae18662b648e52a01131f4654
// input: apps/web/app/(main)/subagents/page.tsx 6d1fedc4d3c21ef428e7429c21b5d0963a6ce07b752ae91e4c3434da1ef5c9d9
// input: apps/web/app/(main)/subagents/topology/page.tsx a8ad0c9d05cd458769053aee3a262e71b552362ef168940767c5fae1a7dd63b8
// input: apps/web/app/(main)/subscriptions/page.tsx 8047e6fe38d327d9358abf4844e7ac92e82b0abf282eaf7165458f3e8d71ceb3
// input: apps/web/app/(main)/super-agent/page.tsx 6840cfaf9d28659d0f4ec1a3698711b41bd00f4ad5dc438f5761bf0c03769b09
// input: apps/web/app/(main)/support/page.tsx 41bdec039e468b9c6e018f641791d62f182432db3eb3a49bdc9e035d1c04756d
// input: apps/web/app/(main)/tags/[slug]/page.tsx fa5f982a8331bf4ff999765de149ae077e3465a28474d546c208e0c6a6f2f6db
// input: apps/web/app/(main)/tags/page.tsx 1d150f9dca48e30f4fb4a0a73090b701c6f6567697451b57ae9c0ff65b2e226b
// input: apps/web/app/(main)/team-knowledge/page.tsx ef531f17b6cd69d505035d47c77840611bf464d08e798fdf5687832b447ba6c6
// input: apps/web/app/(main)/team-memory/page.tsx 0e23650f045321e46398302a7cef0fe5e530f16b342c564257bc63569d58214e
// input: apps/web/app/(main)/teams/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/teams/page.tsx 15a211fa077a2b74d38c722e6d602a7f106bd5a676f17318a94d465e5fdd342c
// input: apps/web/app/(main)/tools/exchange-rates/page.tsx 8b01b452946bd06f150307ffbee7530f1880a0044f2b9cf0ea9bcdccaa588f4f
// input: apps/web/app/(main)/tools/page.tsx 5ecca14027a0bb6fe56276f47fde9a6dd06fc80e628c523ae6335b2ce9a49791
// input: apps/web/app/(main)/tools/pdf/merge/page.tsx 0b528f23edc11bdb05260a1b441a392e3774e23fcc71e815415f3ae3c4ab11d2
// input: apps/web/app/(main)/tools/pdf/page.tsx e82f5e57e3c59cf5f667dadd75eb4d7776b961632db48a4e4468a917418e728e
// input: apps/web/app/(main)/tools/pdf/split/page.tsx 1b2dfafc19420a596a4a7469ab37e8c3bf856af4cfd47bd239d8bd4b59023b8e
// input: apps/web/app/(main)/tools/pdf/watermark/page.tsx 6b4ac3bc37753606bc47e7aa74e2f51305b65f0391fe22580903cd8eacf47329
// input: apps/web/app/(main)/tools/voice-stt/page.tsx 6c2991c65275a9698fdaa99655bad4d46cd867b1ac3f4c5d94fd3d081dee672d
// input: apps/web/app/(main)/traders/page.tsx 89061de0b9ecb3c4646a3cf21a0dfdd4c380f088ec6e7abd6a6fec6f52dd5c13
// input: apps/web/app/(main)/use-cases/ai-design/page.tsx fe912e837200d0ba2f1e41d12521c2e1dad276a24c03f1d2401fa7e45398e956
// input: apps/web/app/(main)/use-cases/ai-edu/page.tsx 4511e9a106bea3d2343e95f18924812a4bb2f84c08ee2255f62a6379353560f1
// input: apps/web/app/(main)/use-cases/ai-marketing/page.tsx 61083d7275ffc0516e3c9264c2631301fc85cc0e9a2edfff43bf65b77f5642c8
// input: apps/web/app/(main)/use-cases/ai-research/page.tsx aaddc647544a26b01a75f9f26cf1cdbed04760e932bde1660e94324778f31ebc
// input: apps/web/app/(main)/use-cases/ai-translation/page.tsx dbeb7c03deb10760ca5f45b6c867e6670bc38269af0dba8d659b9b26423de998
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
// input: apps/web/app/(main)/user/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/user/profile/page.tsx c97f5335cba6921cd5f1aeed439a26958888204aea1df2b2ca5d3ed38338e8f2
// input: apps/web/app/(main)/user/qr-code/page.tsx 0449910812e78aad9b6555f8ff2a8adccde7788535406624ca0b1b5d752dfdb6
// input: apps/web/app/(main)/user/realname/page.tsx ad56d5086fb8f60cf90a81375acad889d9bff53c907dc57156465c640c353fec
// input: apps/web/app/(main)/user/sign-up/page.tsx bca44dc166cecbdb7d6ff4ad39e739e677b5d26b133e2f5df7e733fc68f45f97
// input: apps/web/app/(main)/vip/details/page.tsx d4a663c1f7dff816a226cba08b4ed2c393d72f536433c3f3947f7ab71de61e9e
// input: apps/web/app/(main)/vip/enterprise/page.tsx 037b8ea8e9a83823d997a08c3ab2949d121c701947bd4ec1a9e0958b5cf3df12
// input: apps/web/app/(main)/vip/license/page.tsx 1833886c3723f477b6dadd5216a51aec67525b8812d20a2f41266bea53007e0d
// input: apps/web/app/(main)/vip/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/vip/referral/page.tsx 71084773c75fc40573b089965a9f41f55cd4de9b70509527aaf2c2e754f9ebea
// input: apps/web/app/(main)/vip/refund/page.tsx 370a35008f2e7725fc536d4e88c3846e998d2fde4545b2e7b853037fbf63fe10
// input: apps/web/app/(main)/voices/page.tsx 5e4c0a8dd5c188e3d59a8b8f1c49f95a08f06f727dbe460764007f1a050e49f0
// input: apps/web/app/(main)/web-tools/page.tsx b404379915537504eefa523e812d94487cc5e3c56e4dfc8d8be2696ac10e7581
// input: apps/web/app/(main)/workflows/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/workflows/instances/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/workflows/page.tsx 230bf5ae81894d610e7cd6802b5d2556f605e92d7dcdccf3c724824af123a2a1
// input: apps/web/app/(main)/workspace/[id]/page.tsx fd7ddf05a568d9239ddfe7ff4e802a15b45251d17987877e2789d1e7ef9093a8
// input: apps/web/app/(main)/workspace/page.tsx 36c64ed75b0fb52b0a869ca98cf809206bf219404cfaad48d999f397af8057d5
// input: apps/web/app/(main)/workspace/permissions/page.tsx 26c5352b4d26d68090dbea027dbfaa16ad0962c9d0aa253ef69ad7a32b173d57
// input: apps/web/app/(main)/zh-TW/use-cases/ai-design/page.tsx b9f6145e08ffb2508ec59326f51178841aedd25444337fb929fed511d5b24cc4
// input: apps/web/app/(main)/zh-TW/use-cases/ai-edu/page.tsx 0a2f9bbe7f7b9a146e290ec454b4a6cb3cdca1d8ff7f98831be96e5e6bb6aa0e
// input: apps/web/app/(main)/zh-TW/use-cases/ai-marketing/page.tsx 10b871136782a1006b5e77963692fac719576b35d7b39723a50bef16501e8c3b
// input: apps/web/app/(main)/zh-TW/use-cases/ai-research/page.tsx 0d4ad81477e9279799647d77beaa86e672de86500b7cc1ee5f7442f92dd50cc1
// input: apps/web/app/(main)/zh-TW/use-cases/ai-translation/page.tsx 24c4d7ebd95ca0ce175013fff7538a1aa4cc0ea810574b571d4f36cb0d771243
// input: apps/web/app/(marketing)/page.tsx 74088d1161d184463680c0d55c4f4b61d623a4c80d4a6c3206cf11cf41da5d3d
// input: apps/web/app/browser-pip/page.tsx a698e3124224fcc0ef69cadd6004e91a50090b2ba44a55ed2db654a74810526a
// input: apps/web/app/en/agents/page.tsx bc9c591c469658c84833978e9d13d187d04d13591fc46a4c7c2dc908828c0fab
// input: apps/web/app/en/docs/page.tsx 3ad6f150a911e060af19e3c43d23fe09f8f4f3f48b9d21e5168a1ef1f0e76e27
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
// input: apps/web/app/status/page.tsx 060e5ab1291abffc628d031602b6a3af5444ae228889cdf57bda6cd18c506600
// skipped: excludedTopSegments(sso|h5|api)=9 pages; duplicatePaths(保留先扫描到的)=0
// generatedAt: 2026-12-20T06:42:17.658Z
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

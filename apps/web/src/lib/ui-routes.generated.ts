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
// sourceCommit: 21ab14574f7e3d3434a8bdf2ca8593835f8f5f58
// inputsSha256: 3c6665ea0ce3418d024eb0696a4781a2655ea4ae17cc81fa8081e43fd0655d04
// input: apps/web/app/(auth)/apple/callback/page.tsx 89fcde351942f1e6cd19e976c3fec39222e80a77396a1d413d16f450d9f95cd8
// input: apps/web/app/(auth)/callback/page.tsx 5c520fe4b95ed2f55bc6ec9b171f5cdd1deab6834238931021082337e3fc26dd
// input: apps/web/app/(auth)/forgot-password/page.tsx ebf3e4b50c09d9871131b9fbdc5cddb79c0f9c73bc5775c5ce56dd08a0fa2443
// input: apps/web/app/(auth)/google/callback/page.tsx 778afef2ebe7dc574ecbccd2167821beeceafc85382cc082b3f6786d2c6b75be
// input: apps/web/app/(float)/company-float/page.tsx 1515b9021bc311a061e16918b71166f58fb35c5a26f96ee554f4c64e5f095adc
// input: apps/web/app/(float)/master-float/page.tsx db75ed5d8a949fb42faac4bbed14c257ed30bcac8ff5216a858a34b22af45872
// input: apps/web/app/(main)/a2a/page.tsx 71ba277c772cc55b398dd87ae2ffe979e6b79b37310f65bc1dc2bb987605e8b2
// input: apps/web/app/(main)/about/page.tsx e2c2819f124242e0d4e48cfb809c9e76fc2cf39369040d9f8ca6f60c45246666
// input: apps/web/app/(main)/account-pool/page.tsx 367e68b65e0328e3be5485a26433c8569e76589d3de89ddcdc923f580944ce3a
// input: apps/web/app/(main)/activities/[slug]/page.tsx d5edce4d9fea817d0ef01c52d6cabc276d819f463e3d377e7b52aa60f3301da8
// input: apps/web/app/(main)/activities/page.tsx 22324d307fa3a97a24be140b04e9238c651c7d4089d0aec9156940fa0ec81290
// input: apps/web/app/(main)/admin/agent-rules/page.tsx 66696efaff6523cda467ddb154499af99420d1134ae8cb18d6cb7aaf96b62545
// input: apps/web/app/(main)/admin/agents/categories/page.tsx c59f6271ac4c398dac422017a797658b82808e68b129963c9af35b6bfd0c6ae0
// input: apps/web/app/(main)/admin/agents/examine/page.tsx 99250010cd6ec74b6256fb00d6321bf6fe1a4119e80566a7eb03d65cee755c0c
// input: apps/web/app/(main)/admin/agents/page.tsx c8834f6ec5fc107e2dba8244a32c540baab4fc0eeb5d2f66a3e7e0dfe0c48bcc
// input: apps/web/app/(main)/admin/agreements/page.tsx 1e03efcbd0e56db9cc61fc79c661c9505d41678d1546c262b1b68d2a0c81bc8f
// input: apps/web/app/(main)/admin/ai-cost/page.tsx d50e822b6225d7b14f2080c9f26adf2fe0fea57e17d0488ed57fb873381ec8e8
// input: apps/web/app/(main)/admin/ai-feed/page.tsx 86571cb059359892c6ed3771a0ab0ee15ae840fd565fd7244f6eb871cc23e74b
// input: apps/web/app/(main)/admin/ai-metrics/page.tsx f33337e4310dc1345a4ee22c038c487601b4325c6e4eb958c7053ae70eea9491
// input: apps/web/app/(main)/admin/ai-models/page.tsx 516f4d01f1ee2bee62302020f4405aa2ba9d56e3fbcde7588c6b8b399983a9fc
// input: apps/web/app/(main)/admin/ai-skills/page.tsx 777cd72d41b76c4e7a783c569742a1709a6134b3010df3a2e9a1da9cf49c08f4
// input: apps/web/app/(main)/admin/ai-world/sites/page.tsx 2d03b97c64d640f7ac147359bd90629b889563e7448de84eb3e64ecba33a99ee
// input: apps/web/app/(main)/admin/announcements/page.tsx 325cd303a3ad69aa70e4fe665c6f71ec41dbb74f4a1d146606dc7086ce920bac
// input: apps/web/app/(main)/admin/articles/page.tsx 0e58ad6b4480395320d7a85c28ae4c63489684c9a82e93e375a27d43fd6394f0
// input: apps/web/app/(main)/admin/asks/page.tsx 9e9ae9fafa43e91a7f00c24da292bc9b946eee85ff5780707e7a000c4bfbb80b
// input: apps/web/app/(main)/admin/auth-user-vip/page.tsx 55438f01f4e3592233c67f0e99519562a9cfad05d4a00faece6e75696c71395b
// input: apps/web/app/(main)/admin/backend-health/page.tsx ad434d271d75d12993d6f900c603d271dce0149d163e1dbe4477390758d332f6
// input: apps/web/app/(main)/admin/backup-jobs/page.tsx aa3afd6776a117643fca3573ff45e1e59c250c638773e1e8405adf8658e2c1cd
// input: apps/web/app/(main)/admin/behavior-analytics/page.tsx 857d4e7ec41dfe6377b0a24cff4e68d4530750c734325347f7e8a1e8af79d127
// input: apps/web/app/(main)/admin/behavior/page.tsx 551a14a51ffdf3bf2c9393d068c8943ce7cc8375d42aa09b97a6765dd38062a6
// input: apps/web/app/(main)/admin/bi-dashboard/page.tsx 293a00fac794ec3411ec08ab025aeba3cac64918e2e9ccbfa4b8edb158c2e091
// input: apps/web/app/(main)/admin/carousel/page.tsx 6bd992ff8533550a2ea76306b06b68441949bde164b87b74e254a6b71546c9a0
// input: apps/web/app/(main)/admin/channel-quota/page.tsx ee1addd3eecbd328c5e8b52dfb14070421cf4ab80a3870155c9a9bad4221967e
// input: apps/web/app/(main)/admin/circles/dynamics/page.tsx 29e58bfb2d1dd3ce65a97f9c14f11c416265a5666f07874aaaf926ecc8de04e8
// input: apps/web/app/(main)/admin/circles/page.tsx 290d6969837c4f282438d495c90345cb6e64ecd64950b9b5a4df5e8e547f4bc3
// input: apps/web/app/(main)/admin/comment-logs/page.tsx c6aba4c1ecc6f8d83fea9c88f1fbf16e28b2d91f6c234ae6288dde7fd3e1f23a
// input: apps/web/app/(main)/admin/comments/page.tsx dc5291d14b0972d48575a359670bea7c8bdc63c00e8970a44a7c25a21d842cda
// input: apps/web/app/(main)/admin/configs/page.tsx 5aad4fb7772451ed091dca2103773b78c860b0623fd7374c1a25876203c71cfa
// input: apps/web/app/(main)/admin/crew/[id]/page.tsx 0cb265cf2917bdf5ffcf0ef2ce1a49b6bef705a49958a57159cb48356ded129d
// input: apps/web/app/(main)/admin/customer-service/page.tsx d93c4862486236c1ccf24af37e1544a909aa4c96cf1d7a758cf2f59b1380e4a5
// input: apps/web/app/(main)/admin/demand-audit/[id]/page.tsx 0cb265cf2917bdf5ffcf0ef2ce1a49b6bef705a49958a57159cb48356ded129d
// input: apps/web/app/(main)/admin/demand-audit/page.tsx accbd5bedd8e68d8ec176d580f95303f5c233765bd044a7e66db0ad0ec02627f
// input: apps/web/app/(main)/admin/demand-square/[id]/page.tsx 82495d848e1a2884e2cb3ac06bc1853bbdfb680ac9ae475919d832c25d497443
// input: apps/web/app/(main)/admin/distribution/orders/page.tsx 726c5fe8a37cfaecf1b48eaee50dff39ea16d88178cbc256c2940640d0ffa495
// input: apps/web/app/(main)/admin/distribution/page.tsx d90caf01513fc543afd35c66f1b50d8fbbe88c94a1b951e5e20b0132f558d65e
// input: apps/web/app/(main)/admin/distribution/rules/page.tsx a707438798ca420417043d13ce966f15e436cf02e67ab079b87052c7dda5bef0
// input: apps/web/app/(main)/admin/distribution/settlements/page.tsx e56dbd6420302956edde5d581925e66f7ffe9c491d34e59f959d0e4d8e40cdf1
// input: apps/web/app/(main)/admin/downloads/page.tsx 8c1aefc5683cf2f0d2716643b98372d601ca353b827c5f21508f84a0709532dd
// input: apps/web/app/(main)/admin/edu-settings/page.tsx 338c8ae4fcff6451465f303b389dd96387f662d0c26585435272ea29f1834ae6
// input: apps/web/app/(main)/admin/edu/answer/card/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/answer/online/page.tsx 917fe9aaace4ce5113871815a771f81dca3785210c1de0c59d4e96fe045443eb
// input: apps/web/app/(main)/admin/edu/answer/programming/page.tsx 3751243ead878cba24cfabc1faddbe4a4e1ad01d13cc91974289436d02140faa
// input: apps/web/app/(main)/admin/edu/certificate/issued/page.tsx 22c87e08e911e61f661b184e2f8d81bad3965f3b63930ad5ffad5e9b9be5ce51
// input: apps/web/app/(main)/admin/edu/certificate/page.tsx de675485b78e50cc91820dfa22898d01ebcbbb7eaae9035e5b862879e94cbcdc
// input: apps/web/app/(main)/admin/edu/certificate/templates/page.tsx 56e8973d937c3a59a90f43413230f629e62898a81653c9555a5dd784f51e0bc6
// input: apps/web/app/(main)/admin/edu/class/members/page.tsx 34793afb8e4b7ff9168ecd217e05086328ac793f5a7ef8e2f3804c4ba5a83f0d
// input: apps/web/app/(main)/admin/edu/class/page.tsx b47cef201cf6260293752e0e60f07a4d553e14e1ec0006e97aa32d9e49323a82
// input: apps/web/app/(main)/admin/edu/class/schedule/page.tsx ece9e8e1bdcda42ed481e23d079ebe4833cad58e827ecfee4fe71ade78c03a2f
// input: apps/web/app/(main)/admin/edu/course/categories/page.tsx 09919fd63467ff3b383c9ebffc28e5fbffe09def7dccc78f9d7bf5a9c7f79c00
// input: apps/web/app/(main)/admin/edu/course/chapters/page.tsx 18d994989b136cb9b561d6f16bc7b2901f7334e970eacfa5181b14f0bf0f4503
// input: apps/web/app/(main)/admin/edu/course/page.tsx ed9e4568f2844043834f56386823ec6a6213f94d94f5cd5b0b28faff3c28c17f
// input: apps/web/app/(main)/admin/edu/course/pay/page.tsx 8c56a12b5ec2ba3ae48049d89c7c2173f2752179a9e7111dd91bef00a7d440c7
// input: apps/web/app/(main)/admin/edu/course/trash/page.tsx 3ee2d7fe06e324c8f71779d3e6b938402e47a2f5a786474a8b5e629a67688c6d
// input: apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx 0eb239e8e2c16376b6ded7008319303cd9ac3110ac9aed747e815d6b9fb57157
// input: apps/web/app/(main)/admin/edu/exam/categories/page.tsx ea79f2da61021574ab4cf1840705249ac16b2fe4c3fca9b8ae6a80921e277500
// input: apps/web/app/(main)/admin/edu/exam/grades/page.tsx da8111a01c8efd58b5b1281fcb31fd981c50168f279d6b60f32046e5d2fc6a05
// input: apps/web/app/(main)/admin/edu/exam/page.tsx 2c2208a6f1b098f56eca0246d1d786cbf4aadbc3955a0417324786021b63c2ff
// input: apps/web/app/(main)/admin/edu/exam/questions/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/exam/ranking/page.tsx daf31578e68c38d92d0113d6bf1fd81a760eb5a7c0845ae24f825f20defb8df4
// input: apps/web/app/(main)/admin/edu/exam/records/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/finance/invoices/page.tsx 83b4a61c9d88beeea43eb7bba802332590cadf402037b6b76ed650b446994d18
// input: apps/web/app/(main)/admin/edu/finance/page.tsx e6bb53718fdbb70a6407656e444fa943d1b6ce74abfa180d69809f1a194dec3b
// input: apps/web/app/(main)/admin/edu/finance/statistics/page.tsx 3579543432af00e9ac506049b48edfc555c5d127039c1590f937b95b8b7001f7
// input: apps/web/app/(main)/admin/edu/learn/community/page.tsx 3dab61e5939a466d877a752bc90d01d51bb9bd50d8388cd8b8f1dee92045b2cb
// input: apps/web/app/(main)/admin/edu/learn/homework/page.tsx 4faba8a968aeae18f5bdf59849f58481c792c6c00a38938e0273df692b1edc03
// input: apps/web/app/(main)/admin/edu/learn/maps/page.tsx 73d60b7efdee723c6e48590524bc64984d70b1ce60844fc1f484583a645e5c86
// input: apps/web/app/(main)/admin/edu/learn/materials/page.tsx 9dab05072acf0caa59683ab70934801934d38ca7debd949ef317a2d0f43445d0
// input: apps/web/app/(main)/admin/edu/learn/page.tsx 1aa71711dda3feb92cd5e6d4b11b0ff4cd5152aa41bad5b275467d773973e9cf
// input: apps/web/app/(main)/admin/edu/learn/plan/page.tsx b23bb8d10646465edc3df2b3c07ff16e5162cf2eaa9c0c79cf4d9c51ece16678
// input: apps/web/app/(main)/admin/edu/learn/recorded/page.tsx 1ffc00eb360efa69bd7d4f0b83a9179fe4b644b7a646828cd379f08cac447eb3
// input: apps/web/app/(main)/admin/edu/learn/records/page.tsx d119e8a27f474d6f00db38b7d74880819b452c7e93dca9dc58bfc516c9789a11
// input: apps/web/app/(main)/admin/edu/learn/remind/page.tsx 7da658d90b72e921b2df980cbcfebf81652677a5fa241d1d397b01e5a549bdb8
// input: apps/web/app/(main)/admin/edu/learn/signup-batch/page.tsx 9d498e367317b835d574fdfb0bfe55396e2f156c977010bec7e531eb0e1f0a28
// input: apps/web/app/(main)/admin/edu/learn/signup-batchlesson/page.tsx 0bddac00feaa297231f0f39bea969967243aa9d411694c818f4235a5bd267886
// input: apps/web/app/(main)/admin/edu/learn/topics/page.tsx 20960523aedcfeeb2f33bb253ea885d96b528b32d678cc892cdebd12b11a3b99
// input: apps/web/app/(main)/admin/edu/page.tsx e07b593c569c009d1d4d6cbc72906b967568e3f6b756878821d2b603b29efd4f
// input: apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx b823506c52280cf3be3e8ee4f7942a1968e42fd75fdaed441904bdcef2e17687
// input: apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx 4f3a4ba1cf88389bd22a24f621f95f501917d675ebab612d56916309615e20d5
// input: apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx 68490a228ed4c26871ea7b13eeefe43a3f059befe556b8c589a03f7a40ac35ce
// input: apps/web/app/(main)/admin/edu/reports/signup/page.tsx 5d94e796ceb4759f3d77a3f859f54954d9ecdf5a19e51213572fc25bc08179f5
// input: apps/web/app/(main)/admin/edu/student/detail/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/student/levels/page.tsx e50db237da95ce926297fa6f7d94f0b2e0e5c9317e309bd236b163796e2731c8
// input: apps/web/app/(main)/admin/edu/student/page.tsx 3669447a2730cbcd37292ca9d88292362dc5d4cec1835077d555f7dc69296b84
// input: apps/web/app/(main)/admin/edu/teacher/detail/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/teacher/page.tsx e8a71a32891b909ad8ef862b92b6a48bcec280710e753b584e20eb4afd364661
// input: apps/web/app/(main)/admin/edu/teacher/review/page.tsx 64bf7cabb1d30c6d681589e5a1528e49703cd772a2a626d0d65b640e8f27a076
// input: apps/web/app/(main)/admin/exchange-rates/page.tsx 967133baa041a63f7303d2156e2afca89f177572005931b657d30f17200624bd
// input: apps/web/app/(main)/admin/feedbacks/page.tsx 66c487ba3425dd146825ace1af8aed3b84d3b239fd1520534c48d4d3d1b35568
// input: apps/web/app/(main)/admin/fiat-account/page.tsx 0571295a345b60961eb284c9df48c6d1f8a45b67c7a63590b37cbbd22890b55a
// input: apps/web/app/(main)/admin/gen-apps/reports/page.tsx 3099d6ff175f05d47937640978cc5e2f2b782e22b9732fa7db75f8d644f444a6
// input: apps/web/app/(main)/admin/gen-ui/ai/page.tsx 3f01b11889a79b8169a55442844a99b6eee0e2a02044bf1905156da8cc52c02f
// input: apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx f6b5de8d4bbaeb3f0157cfb17df5cfb175ec243feb6b09110e89efd035c6e3cb
// input: apps/web/app/(main)/admin/gen-ui/drift/page.tsx 36f4433d0f8e7932193285f351cc8a8cf5ffd01b47efac67d210e30282eeec43
// input: apps/web/app/(main)/admin/gen-ui/page.tsx 1387a72915e14f34bb4d29c8bf0a1230300f448f7a39c3c4db8a6e89643ea3ed
// input: apps/web/app/(main)/admin/gen-ui/preview/page.tsx 78566ff893d1c74afc1242e195ccd00d72d5a5bebd28ffc41607c15bb2c3416d
// input: apps/web/app/(main)/admin/gen/[specId]/page.tsx fcfeae39099709ac0c473dd4fac693cabfc2be9c7db1824a1a0453d8340c674f
// input: apps/web/app/(main)/admin/hr-approval/page.tsx 766ffdb4dc1e8a05d427cb5d2bf5ef556d02dc3e6dcb73a01ec42b43107e85e8
// input: apps/web/app/(main)/admin/hr-attendance/page.tsx b242f6e7bc3f6e8804fe4a0a1e16be03cf9ad6c260aa254ae40476b535f1012a
// input: apps/web/app/(main)/admin/hr-data/page.tsx 9689f21ad9dc4e7f39bdeaf38efc0ddbe35519ab30ee3d0b7984241f1376dc33
// input: apps/web/app/(main)/admin/hr-lifecycle/page.tsx c54f8b4a014a688eaf4e85a0bd9633ff76b66dd5b069a129db40834692777b75
// input: apps/web/app/(main)/admin/i18n-dashboard/compare/page.tsx e42bffbc57cc217faace4c5ab6e84175788009b549d13a2164453b78bcc0a865
// input: apps/web/app/(main)/admin/i18n-dashboard/missing/page.tsx 69cb00b6148eef56c21c0c018ed927610e11bdd5749f2c1c7ccc34500cb34033
// input: apps/web/app/(main)/admin/i18n-dashboard/page.tsx 8ef9fdd0d6530665745259d1ef2458d982da31757c825414bb928f509e4e5a21
// input: apps/web/app/(main)/admin/im-channels/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/admin/invoices/applications/page.tsx c1b0efb0b1cc1b720e9d5a0fbe956ef0e1ad49f5e008444a7d3da8ba6c5456b3
// input: apps/web/app/(main)/admin/invoices/titles/page.tsx 3efdee6ed5688fc8bf9b0d7a28b815d852eed5918c0dc52696f1d973a5f6e6bf
// input: apps/web/app/(main)/admin/live/categories/page.tsx 79a1cc0d600581d79efe1e5eae26dda54b56022bb74b0c14a35dc2d30e72a892
// input: apps/web/app/(main)/admin/live/lecturers/page.tsx de44e676bb6daa97c08d914695312a52b7466680117f52f79d9729969725fef2
// input: apps/web/app/(main)/admin/live/page.tsx d9c214fb45651341663035d9a27cdbc8432f7430da67aa73479adaf94cfc436c
// input: apps/web/app/(main)/admin/logs/page.tsx a08402a6ab077de11152a92ca3821340f4dc9eaef50bb3b3b4a7a27f0ea66549
// input: apps/web/app/(main)/admin/lottery/page.tsx a96b979df64195e8ea0361d26947118ed67bd6c84c439d59e11d102b8ff93630
// input: apps/web/app/(main)/admin/member-groups/page.tsx 4ef523e499fc474cc88f8f064c999a0aed838f06be16d4c694a8a7753e83a946
// input: apps/web/app/(main)/admin/member/blacklist/page.tsx 5984b83898deadeff73d18ed1bef06c99c3c2762e214742feeb948133a8e0ae5
// input: apps/web/app/(main)/admin/member/companies/page.tsx 67091ee6e33d6dea0cfd628fc0d5fd068366bc44bbd01a9bf48c204e80a0c7b3
// input: apps/web/app/(main)/admin/member/company-types/page.tsx 2422f7b0396c33fbd3d6a04c86fd5af74bfc9b67689105c9f63b8976e9c66eed
// input: apps/web/app/(main)/admin/member/departments/page.tsx df123fb72553a1861f603c69b7a257c710da37e357c20028adbaa476186cc03d
// input: apps/web/app/(main)/admin/member/logs/page.tsx 6bb8f9aa7dfc67d2bcc4bfab5de5a936e82371308f8cc6de317e93d76b4fbaf3
// input: apps/web/app/(main)/admin/member/unaudited/page.tsx 05350a27ea7dac375d5549caa6bc9e71fe02cb2abe60e213c5cfd8787ada411f
// input: apps/web/app/(main)/admin/members/levels/page.tsx e71828111f436c1880eec0464ad3c6b940017fcad1c0cd0aa2520b255f474cff
// input: apps/web/app/(main)/admin/members/page.tsx 3e2b535f03d4a692eb34f7bb40d5b8e6fa9c9ba4d3c86a65e91817ff24761dc1
// input: apps/web/app/(main)/admin/menu-permission/page.tsx 32649f0bfc66bf902830937f973fb46562464f08ea265f7a6b925b2b57736e59
// input: apps/web/app/(main)/admin/menu/page.tsx 3348397b52000cc5857493385e0f8dc722dbd15c2671abf73be627f32f1dd5d8
// input: apps/web/app/(main)/admin/meta-learner/page.tsx ebe27443c9f0f591fc825e9fcfa4cd4dd26859d20382495a82e8af56150d4b29
// input: apps/web/app/(main)/admin/model-pricing/page.tsx 653a8b2ec7f794e87ba2bef28ae91f4e6081f77519b713c9b1166e00d5f822a9
// input: apps/web/app/(main)/admin/monetization/page.tsx 5b9d587574e1c2e2b760a7b1333a497d726644d8f99442f1e9dc3dddecd91a8d
// input: apps/web/app/(main)/admin/monitor/alerts/page.tsx d8955ff63d4adfe90fadfc78cba4348d3b3e81e015809a25a1db48d667ba0558
// input: apps/web/app/(main)/admin/monitor/funnel/page.tsx a6beb3d85fd921d03d90eb5193257dbd0954b247092ad4a79d581730b5c69772
// input: apps/web/app/(main)/admin/monitor/panels/page.tsx c98a79a604b730222c10cf2a119054b6f79d0a382d2f971c0538f6adb72564b8
// input: apps/web/app/(main)/admin/news/categories/page.tsx 1d75475391850a660290ffd021ad2a140f4c84a6418ef73a9a9039d5c698e26a
// input: apps/web/app/(main)/admin/news/page.tsx ea248bfcf0e66e9316e4da23831cabbb6c832cdb42dc9b07f895f6d7e00108ac
// input: apps/web/app/(main)/admin/oauth/apps/page.tsx 587a7ad3f2fe57e6f00a8f3f115eaf5a0c9f27f797b2ff7efa451553da8e4060
// input: apps/web/app/(main)/admin/oauth/audit/page.tsx 58d25e475652af4c29da7f84734a5ef50ce5ef575d98520d8c341cb3b022df01
// input: apps/web/app/(main)/admin/oauth/tokens/page.tsx 744bedbcc9abcde6d8f3a910e4adf468aea641ccdeb0d697768aa907899d9eb5
// input: apps/web/app/(main)/admin/online-users/page.tsx fe063659c351f71597e1dbb83def75e59748f59220f6fa7a2db41d00dc544fb2
// input: apps/web/app/(main)/admin/orders/page.tsx 8f6827007f92fc235e4b24b3676a84b8c37331c1d938e8e08bc2e1439543c34b
// input: apps/web/app/(main)/admin/oss-config/page.tsx 753e2d802557ad7524cdf07ba260b066e25e0f4ae20e47c5cea4c00ca6c3c516
// input: apps/web/app/(main)/admin/oss/page.tsx 50cfa530477c164a57b4d67fa6781eb648d10d6cd3920b19ef9950cd7f699922
// input: apps/web/app/(main)/admin/page.tsx b226ee2f211cb22ef93439070600d23ec984c6f9461cdb72e9a53681e8277a33
// input: apps/web/app/(main)/admin/point/page.tsx 807d42ef64baae5037f020b888e19b2ca54cb973aa339edb21af82363cab4e5f
// input: apps/web/app/(main)/admin/point/records/page.tsx 6f2840ba178ebd44b4b54e81a4773a9dd6252f34305f3aa8885678c3416b414d
// input: apps/web/app/(main)/admin/point/rules/page.tsx 37a63b6ff119e59b18dae45d4d1bccbaa51d78ea921de235240a0821fbe391c6
// input: apps/web/app/(main)/admin/points-mall/page.tsx 7dffc99d4b703e1e797f5f2a03090efffe40083673ff5aaf277e1cc9bb931514
// input: apps/web/app/(main)/admin/post/page.tsx 7e31bdf99698617e3a7147d7acf42ab9a11074f4a94ab520cdd9df7d35ba2a33
// input: apps/web/app/(main)/admin/private-letters/page.tsx d6653c48b2b37b0e14660ba07ae8327f230757723446dccb583d1ca68cd47fc4
// input: apps/web/app/(main)/admin/promotion-rule/page.tsx a49d4f3aa0e7a9ddf1265f68e47582b364273d015886221ec7a17ddb9267160a
// input: apps/web/app/(main)/admin/providers-health/page.tsx d04f85ca59dc403ea5c10e151aa05a3b8ea5fb0d7ac7225428fd5bedab743034
// input: apps/web/app/(main)/admin/refund/[id]/page.tsx 0cb265cf2917bdf5ffcf0ef2ce1a49b6bef705a49958a57159cb48356ded129d
// input: apps/web/app/(main)/admin/refund/page.tsx caefa9d40fef345e1599d7c40f272b91faea2abca132ee91030548ed985e2a00
// input: apps/web/app/(main)/admin/relay-param-ops/page.tsx 7d1413d6694eb657f5f2ba9770ea7868e86411cd957563f6a858b91402d6d060
// input: apps/web/app/(main)/admin/relay/account-pool/page.tsx 3f7723b0f8b2d51a15d8a64225e2573993cab9f09f3b071cfc59494c8ce1a4df
// input: apps/web/app/(main)/admin/relay/alert-rules/page.tsx fe67d9bf6dc24f47e4fbf97d5fbd4bfcf3857990046824527c5f7b256b9fadc8
// input: apps/web/app/(main)/admin/relay/auth-sessions/page.tsx 830ab6c9edfd7f20ef21a64030f1cedddec2e0fe35d1aa10c90634a972c448ab
// input: apps/web/app/(main)/admin/relay/capacity/page.tsx e7febd454bfcd1fce88f4a09768cac2587eab575e6a2b2029452ae8b69b542cc
// input: apps/web/app/(main)/admin/relay/channels/page.tsx 697ee5e50a5a7820f2e6a36088fd8b3d399dacfad40a2809da3f08d6e140bf26
// input: apps/web/app/(main)/admin/relay/data-management/page.tsx 0ca6482ee2a4d9eb5ddbdb256d71f2749684f0db2ec54b7e97b23829fe3c8285
// input: apps/web/app/(main)/admin/relay/discovery/page.tsx 745abed105e3bdd5badb4704a9bf100827e54f84e71d1baa9ee1be4871d4202d
// input: apps/web/app/(main)/admin/relay/enterprise/page.tsx 694da7fddb5baa916f7bb8fa14ab699794e140ccc5437fd992dc881eb59cc9c0
// input: apps/web/app/(main)/admin/relay/error-rules/page.tsx 6f61d7b4c4cdb98d68d01cd83d637f459617436692a8b7216f84368f85e5033e
// input: apps/web/app/(main)/admin/relay/insights/page.tsx e10d19d5d846354aa6b6aae2832ff98839243d17863a20dd7ff224001db39361
// input: apps/web/app/(main)/admin/relay/key-pool/page.tsx aab6c4c60c07d3ab9c23ee4b418bded870bca889c95e61fe0cd877c1119aba87
// input: apps/web/app/(main)/admin/relay/key-scheduling/page.tsx 6aa9a8a8b0a65a61d0d004a3fded6e662c972b48ffd00c1e420a15e8d7edd6b9
// input: apps/web/app/(main)/admin/relay/logs/page.tsx 1fe1fc5711f2f5efcb5f9ade805939809ce4d6db90dc47707be5c269af1716b3
// input: apps/web/app/(main)/admin/relay/models/page.tsx 1b401f7f2abe46f7f10c25a7fbdb7eef55968655827adc74bc869b5bf997af4c
// input: apps/web/app/(main)/admin/relay/overview/page.tsx 82c5a90cf658e3933df16764d8a5b1434bec141da15a9c41645f9218189dc839
// input: apps/web/app/(main)/admin/relay/page.tsx 63361c68bfb478c05e53a4745c7998e7eac688ee3be6850551d323dc4e63b97c
// input: apps/web/app/(main)/admin/relay/peak-pricing/page.tsx 70678ec6df0c7d4ef064b2ba69f6255933d65abc8d56cc1b817a0b1e3f60c962
// input: apps/web/app/(main)/admin/relay/plugins/page.tsx feea91a05526fa3d7b5007ff1cceff42e72de28b009dd4c6cc3ebb0d38ede832
// input: apps/web/app/(main)/admin/relay/prompt-audit/page.tsx dc42086dad9ad1d31186b9dc648563ccd17fff26212d7232436d4aca50803b93
// input: apps/web/app/(main)/admin/relay/tasks/page.tsx 498c66d638b09cdf0ceb5b62ccefa2bdcfb32319ec557a0b3bbde6f97d619433
// input: apps/web/app/(main)/admin/relay/user-attributes/page.tsx 54c2d04990dea0c274caf00a428b0c939b1043dd496c41137fa3952a00868f47
// input: apps/web/app/(main)/admin/resources/categories/page.tsx 5af796cf40f01c11940a753a905928e27857f80e742a562ebeba8bea6a6c9f79
// input: apps/web/app/(main)/admin/resources/page.tsx 99fb85475cdaab69ea54091839e80643d4e288142f1c55e41da3646f0511f852
// input: apps/web/app/(main)/admin/resources/product-categories/page.tsx 0e9c8d31b022264bd6d4f30b67c57feb360afbefb3ebdf04a75a81134f32ccfb
// input: apps/web/app/(main)/admin/resources/products/page.tsx 5636b34415fe1b8039f7b7a3ce84314970912e95c55bb8c16085efcedc2e0e40
// input: apps/web/app/(main)/admin/resources/tags/page.tsx e667116cd6559ad7c1052cca09cd8f478807e99020582acd1a2dd7e4f960f218
// input: apps/web/app/(main)/admin/revenue-stat/page.tsx b8090014bec0c04f8a27cdf31556f4b5f888fbe3bec99632150619e3b3c3ae0b
// input: apps/web/app/(main)/admin/saas/[slug]/backups/page.tsx e394c8a9eb2d1a085d2024a824e0d34a06d1755a16a9c21b031c7e631cbbe126
// input: apps/web/app/(main)/admin/saas/[slug]/page.tsx e394c8a9eb2d1a085d2024a824e0d34a06d1755a16a9c21b031c7e631cbbe126
// input: apps/web/app/(main)/admin/saas/certificates/page.tsx a92a1155ea9620975c8f7fbc2fda5b90ec154188c49cb597609b84393bb3e92c
// input: apps/web/app/(main)/admin/saas/metrics/page.tsx d4b56517cfd5997f44b388e96830b70c419aad46642d0b262de837bbc165f7ad
// input: apps/web/app/(main)/admin/saas/page.tsx d49e8bde0b57675a0663c95fc36139d793937fd0a7d47af030efa59c073ae3d0
// input: apps/web/app/(main)/admin/schedule/logs/page.tsx 9ad64acf1734e607b84c5af65a3fd928a45e79dd6fade5343126b1cff21865fe
// input: apps/web/app/(main)/admin/schedule/page.tsx 8e869229dfda6649044b76b561a6ba15005f63b36fc3c7e618e69ee483560150
// input: apps/web/app/(main)/admin/search-hot-words/page.tsx 973f8aa174bc6139821b7e630a49b123a4b63466d48a9c46738418fcc9d6b841
// input: apps/web/app/(main)/admin/security/anomalies/page.tsx 0cf68adcc9c4081db0d4908b6546acf6e82d182e0fc71afad23f95ceb50c8c07
// input: apps/web/app/(main)/admin/security/ip-reputation/page.tsx 4e973e425bd9d730e97d41c40a51173e88c57c971333cba20ccfafbc532e422b
// input: apps/web/app/(main)/admin/security/threat-dashboard/page.tsx 22c7d6df713a2e5c32e21fc4ff12a96185cf77f2d00fb4eeb764eca711ff1921
// input: apps/web/app/(main)/admin/sensitive-word/page.tsx 7d28ab2d270b6587850b7e6121e880472e911c1ce1df4bb63809d8340e05dbcd
// input: apps/web/app/(main)/admin/shop/withdrawals/page.tsx d6408d6e4ad1970992a07e4d6cce521472ef774fd68ffc991b94de55c811189a
// input: apps/web/app/(main)/admin/signin-rule/page.tsx 39216799e8dfc678a007d06f58cede2ecb321a76526c46c07aa710f0da26cc75
// input: apps/web/app/(main)/admin/site-map/page.tsx 9b45c530f11a918ebdfa2c10c29467eaac495821db2afb82c5f178fdf6c4fc62
// input: apps/web/app/(main)/admin/sms-receive/page.tsx 629e870110fb434615797da94bc737fcc087dc7834edf0476caa62d016d760fc
// input: apps/web/app/(main)/admin/sms/operations/page.tsx 92b943cc8da82fbcba47bb688f4b6f45c5528072bdf879b1f7b795f7d7aedde7
// input: apps/web/app/(main)/admin/sms/page.tsx bca0d3cd077cbf3294b37d72996a51377afe57fcc6f537bd94cfa7cefe01432e
// input: apps/web/app/(main)/admin/social-insurance/page.tsx be8651e7feb75c9d1629e2a6a90a4162c94c481f0690a7d8f2432ba08fe8fc66
// input: apps/web/app/(main)/admin/statistics/page.tsx fc77d0f3a52d2db09931809efca288058dc1b462333e81795c6e30575a689bc3
// input: apps/web/app/(main)/admin/system/login-logs/page.tsx 64d2ba949912a2ba18f515ce631853eca2e7f1e2b28934aa7227ed2406549676
// input: apps/web/app/(main)/admin/system/operation-logs/page.tsx 343a3f1965d39ea85881af52d9742669c408ab1059568340df3eb6fbb5861ab1
// input: apps/web/app/(main)/admin/tags/page.tsx 1ea8214d8e47c0d4240b145ea778f5caf90f10491685c0e9a1f0d11c155e7717
// input: apps/web/app/(main)/admin/tax-session/page.tsx bbe84c5270aa4e6111a862eaa9e1ee269e42a591adf60d3f0b5961c86d3ae6e6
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
// input: apps/web/app/(main)/admin/ticket/page.tsx 1d33ddd734c7738363f13f8986495448ff2c86863a231bfc875785e26c07f2eb
// input: apps/web/app/(main)/admin/tool/gen/page.tsx 3e9270a3ef43e1df4488754da138c503e6e21902a9adeeb85e6f142469494252
// input: apps/web/app/(main)/admin/topup-config/page.tsx 43c3122498c1a84490eb087eac81737d6e84059ee8c2ac6a1ac226adbaf601b6
// input: apps/web/app/(main)/admin/unauthorized/page.tsx 17e60967c96e752ff19c0ed8f31cdd436f33cedb2c358fe0658caf255077baed
// input: apps/web/app/(main)/admin/user-margin/page.tsx c0a92a73ccb68ae29cfa894b189d0eeddb660f390a0f9479bc24b3a1ec0f17f8
// input: apps/web/app/(main)/admin/user-stat/page.tsx 4807b7ea44569069bc8c09c0c140e4e09bdabba6bef9ba274ff8541c802126f8
// input: apps/web/app/(main)/admin/users/page.tsx 1be80735a4122f0e641a42ba86cb715dc80e9cc49ece26693e5a4c614d77f639
// input: apps/web/app/(main)/admin/video-logs/page.tsx eda2d8ec4cbf265ab0ef410cb8ce5c766d490f14b488be0471f95d84425c73f6
// input: apps/web/app/(main)/admin/vip-enterprise-leads/page.tsx debe32dd23dcbeeff07ebeac47bfa8acca8447dfcd5d422cbf4b67c9916d6e03
// input: apps/web/app/(main)/admin/vip-funnel/page.tsx fde06bfbed5a99bbeb8e20860087042fbead4e7fc16250a6c8a98d2dde638c57
// input: apps/web/app/(main)/admin/visit-tracking/page.tsx 05c43bfc56c0cb7cccc4f47beafe19925db118e68c31ddbf3e2e26446f6c0a28
// input: apps/web/app/(main)/admin/visit-trend/page.tsx f2a4038d7ccfff6d2f492588ccb2e22f38f91a855e4832d85265248ae3596eb0
// input: apps/web/app/(main)/admin/wechat-hub/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/admin/workflows/page.tsx 08fc72f0ccf6c2ec6c1b85e1f0b0906156bbbe6b37624a8acf130a6f45c6d898
// input: apps/web/app/(main)/agent-canvas/page.tsx fa0fee8333bbd6d650a1a7f297700993d52a00930f509f5f40dc00c7b8579889
// input: apps/web/app/(main)/agent-kanban/page.tsx 407708aa64c2e3312a29b075597f5186a32517d3c250659b2a5c20e08839af12
// input: apps/web/app/(main)/agent-plan/page.tsx b9bfb43736fa7955ec0aef8ff68c5bf1122fd3eedbe520f3e5adac1361974473
// input: apps/web/app/(main)/agent-plan/progress/page.tsx 13ca4ae82abb9433bec58637303def5d9d4c8e447a2964e88e4e8a9c2fda391a
// input: apps/web/app/(main)/agent-runtime/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/agent-timeline/page.tsx 78671fd44375cbe11c6384c2a0b5ac4aedd019d684bab3284ab64ecfc00de263
// input: apps/web/app/(main)/agent-workbench/page.tsx c5fa81013cfdbc69a984946ffac5755ec1be4e7b8d46a923734922b628ead123
// input: apps/web/app/(main)/agents/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/agents/categories/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/agents/categories/page.tsx 16e4982d1156782821741dcd61918b1dca18cc84dd2a7bfd6079a8a3165ba2eb
// input: apps/web/app/(main)/agents/create/page.tsx 1f0b7d0493d3678ddafa1e1accb28f986fea5a2d1a366c15deedcdcad80ef4fb
// input: apps/web/app/(main)/agents/edit/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/agents/featured/page.tsx eaaf3b9c4e9dcea37cc840290e50be492e212e9de1a193fbeddeafe404768ca4
// input: apps/web/app/(main)/agents/my/page.tsx 123357fdef1b778a64c81c2766eaf3b592a6674d5c3e46a1c61de2cc94792268
// input: apps/web/app/(main)/agents/page.tsx cd9616ac434dc313a8884542ac52663afa5bb2ec6a6e5968ec5caa9f7527f668
// input: apps/web/app/(main)/agents/stats/page.tsx f675dc2c07cf47d85698073c72702703dc118bcb452bb2af82ab53ba3c053428
// input: apps/web/app/(main)/agreement/[type]/page.tsx b167330246e0fd2998b8edcb706edce7a077fe2ad3c3f343554bc7921ddc8472
// input: apps/web/app/(main)/ai-career/page.tsx 6ebc11357c9ab9da89d65572e8b24c59cb448edcce488b2cbdc2e12ccff166a3
// input: apps/web/app/(main)/ai-generation/page.tsx df2762339285f36369239c3830e3325890ed53a1089c47bbd65aaac11ad27002
// input: apps/web/app/(main)/ai-generation/video-tasks/page.tsx 4fe491bf69c38d6557ff70f8badb79e4667c95f96f75db9eff5bdebdd02191c6
// input: apps/web/app/(main)/ai-skills/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/ai-skills/page.tsx e555e67eebda0e8e015989867df1e4da462aedcbec47e9798b165c5a5a9ba1bd
// input: apps/web/app/(main)/all/page.tsx 87aab72500d3c331fe9db030f1144bdf1792caf28783646b2fc30fba50f3873a
// input: apps/web/app/(main)/app-permissions/page.tsx 2c545a93b76c0a231440ba9d43ac6df057141d2d5a65d84d24fda2960df77915
// input: apps/web/app/(main)/app-square/authors/[userId]/page.tsx 72b0194f337be5c3c41fa5b40737bcb37273ab190a1deaec154bda3cd81d52e0
// input: apps/web/app/(main)/app-square/page.tsx 81b1eb80ce23d27fd371c576027e3f38e274c4eedd78c582fd31b3269d0093aa
// input: apps/web/app/(main)/apps/[appId]/[[...pagePath]]/page.tsx 51e6441077a94791443a15ce0ee99a55d93473eb09ba98b3863723e63709cc68
// input: apps/web/app/(main)/apps/[appId]/data/[collectionKey]/page.tsx 8da8c36e7c203f3f26b22c62ebaa55a0655cc13a84171a63400ded466c3ffc08
// input: apps/web/app/(main)/apps/[appId]/settings/page.tsx 2ea874370d8dfd3dd39488b7c12498176184a924d660e39ff6c2fa8aeb3a18d8
// input: apps/web/app/(main)/apps/page.tsx c0d87df9773b722e6bc6616cd418f79d79b28f50dd66d59d9caad0d67de6f8e7
// input: apps/web/app/(main)/artifacts/page.tsx aea2d26992af171a019ca26e312a558e8640c3977f273b25d091b90f345961ed
// input: apps/web/app/(main)/assets/bank-cards/page.tsx 23e6faaf9a91cf5f18cf76151838620008725027d1a3cad80025a174df76eab9
// input: apps/web/app/(main)/assets/page.tsx 9439aed03689e18267921f0e4c11134a6d74db4018b1808ef95b6c47b022f9e9
// input: apps/web/app/(main)/assets/recharge/fail/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/assets/recharge/success/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/automations/page.tsx b97dcd5befda1059085943cd16392237f2acb8e05409160f7e073a52ed604ca2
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
// input: apps/web/app/(main)/certificate/download/page.tsx 44c663c70e8bffad41369bd3edabd53b00f448f82df1f7cfe2268a2ad33f90c4
// input: apps/web/app/(main)/certificate/verify/page.tsx 3a76a90b9ea291c222719062f2de98362560918faa89652307bdfd6c153a67be
// input: apps/web/app/(main)/channel-status/page.tsx cd96a600eeba925827c9f73793fb4458e3585216ee01365efaf23e47378b5319
// input: apps/web/app/(main)/chat/favorites/page.tsx 813586e9e448037b9614b0da047b29d38b0a2de17192c725c53f3e69a49f438e
// input: apps/web/app/(main)/chat/history/page.tsx db9f9943996ecc0032444de93bc43cf27082d46b5e5467ea3fd67dfc5aaa3a6f
// input: apps/web/app/(main)/chat/page.tsx 63e83be49a67272836b1e3bfd75b81405366b79b837eef7e60cd5ca2c7fcd87a
// input: apps/web/app/(main)/chat/settings/page.tsx 9274c27fa9373df9514461508baaffa6bf4145e27fcbc3aa010ee4fdf6f8508f
// input: apps/web/app/(main)/chat/share/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/chat/templates/page.tsx 6e4060f13bae5489134611017f4d544cc56db8c896981b692570af081475c645
// input: apps/web/app/(main)/chat/workbench/page.tsx 9b48b2e08f11da8c24b76650cd9c26cf77eeeb2f73edaef46416571b950019b1
// input: apps/web/app/(main)/checkin/page.tsx 328f39519ed0f800ca33e9912fde376c72addae0752a314d2d44b245c071f849
// input: apps/web/app/(main)/cloud-run/page.tsx e6f22a953aae6ac6ad39b9df8b7d24e1d631936757e87e9e2c63808212c108cd
// input: apps/web/app/(main)/comments/page.tsx a756ad1153542ae9bb135279177d04f1acc0c14135959cecb8bd2d3fe89d5bff
// input: apps/web/app/(main)/commission/plan/page.tsx 2263a57b8f30829f2cee32b510ffb6781575dbe1bebbc727c61e0fed339192c2
// input: apps/web/app/(main)/community/asks/[id]/page.tsx ae07c2530e2b3163778de9d7e0f3acad325e6ec63566770eb3484091995884f8
// input: apps/web/app/(main)/community/asks/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/community/asks/edit/page.tsx bc42779dd3a3442e1af7a01aae0f7217e69663a48ba16bb5c7cd6816ea167b22
// input: apps/web/app/(main)/community/asks/page.tsx 683fcbd0b8e25fd82a6701804d543cc4a75d25978815fdefed7eaf753d1cbdf3
// input: apps/web/app/(main)/community/circles/[id]/page.tsx 59f3a0273b768a8634bacebdf996eefb58187421ca276bab19aa71cda4aca08c
// input: apps/web/app/(main)/community/circles/create/page.tsx f8d7ba67ad6bc83468d18b0ba3ed90ce40d16d716455040a6d2efde92f734dcb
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
// input: apps/web/app/(main)/deep-research/page.tsx 2bb1f465224d15add4c0be482ed98cb18f0e60064d6d6e64a99d3dfd85b7ef96
// input: apps/web/app/(main)/design/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/developer/api-docs/page.tsx 80c35a077344e9e7fea4ed6a072570fbeee48c15dd5e58f81e28f2d50acce070
// input: apps/web/app/(main)/developer/billing/page.tsx a859943954369030df663b501b8c50b4a7f905ea45760b7a53ade9f822b8d3de
// input: apps/web/app/(main)/developer/capabilities/page.tsx 8f2d5bdc44630d9aa212c59f9674d090243e062dfd77144693c591fd73190221
// input: apps/web/app/(main)/developer/conversations/page.tsx 999b15ba2f41320e3f3792f66ec71eed6c8699c2f8505b9c2e01aa4fdd7621bf
// input: apps/web/app/(main)/developer/enterprise/page.tsx 08406767a4d4f1fbadda1f7e4e45eead664d2fa112573abeaefd8b2d83b2ca4f
// input: apps/web/app/(main)/developer/error-codes/page.tsx 7d4de61f2581cc4a0cb98c313a78a13b96cfdc405dfbb6e05f9ac7c08f2e372a
// input: apps/web/app/(main)/developer/ide/page.tsx 42c29f8d9fd8d46fec00270e1d6fbc4a7b7d6343c38b32df070b640bcb9fbe1a
// input: apps/web/app/(main)/developer/limits/page.tsx 84b0891e431ca444f93dec1edf670512b6da69797bac6e37263b0ce8a7eacb85
// input: apps/web/app/(main)/developer/logs/page.tsx d7624a6c90f91f37a0aeb991179fe01b3bd737ec10b34d186fc62b3daee7ed07
// input: apps/web/app/(main)/developer/notifications/page.tsx 31fa9c6218fb9eae3831075ad5e4cefc6e6cdc6138703f633309ba87f8ff907b
// input: apps/web/app/(main)/developer/page.tsx 19c88e0ce3309058515b1e7efd32fe115826f2ad4b3c4824f5203a5494bf7df9
// input: apps/web/app/(main)/developer/relay/benefits/page.tsx a3b7c42968f2ebe785889fa88c4f1e28a03b2dfcfee41315739870a95ae47222
// input: apps/web/app/(main)/developer/relay/keys/page.tsx 996fc6ea7b955972ab1b782e48fe7c3a205da2bd118128c34e404deedb705890
// input: apps/web/app/(main)/developer/relay/page.tsx 038df8bb55a8f37d3790e254983c36431a225c029b4b9f00fc80dd56a2dbeec9
// input: apps/web/app/(main)/developer/relay/usage/page.tsx a3feba28b60c1e5f80ea4b6e58d752bb74a47eb06046967e10caee50d38b00dd
// input: apps/web/app/(main)/developer/sandbox/page.tsx efee346d5b6e3a23f6a6d1512804da7ed130eaa4915b3453f43287ee954c80d2
// input: apps/web/app/(main)/developer/settings/page.tsx 010cfda5c94e80e9fafc95386295a8f7cca4b1cfac821ab429155fee71f17f32
// input: apps/web/app/(main)/developer/team/page.tsx 036bedfeed01197aa453a13e11858dcd8174014d2738e305191fb1d60a732ff1
// input: apps/web/app/(main)/developer/versions/page.tsx bbf67514f5ae2ac397229b980563a865d4a895750bd9f13778db7cab261084a8
// input: apps/web/app/(main)/developer/webhooks/page.tsx 12a796920a9483495efbc4255d3e255f0edae41468087103179c6a49bb1d507a
// input: apps/web/app/(main)/developers/page.tsx 910d713d01c9003a601923727cbb3524fe7f344276d7b4f61615d4f921873cca
// input: apps/web/app/(main)/distribution/commission/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/distribution/company/page.tsx 83e077eb23765db89ff59dc944e87c436ed8d01997b126e5c557f46b5d2a5262
// input: apps/web/app/(main)/distribution/orders/page.tsx 1a3bf5d43e6984c97d5d8fbe2275b774bbc3432990a308e020b63820a5b151fa
// input: apps/web/app/(main)/distribution/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/distribution/referrer/page.tsx 86736fe957b22fb93cbe7f483f2504df5a5486e2f4a82f81acf014d89484adcf
// input: apps/web/app/(main)/distribution/team/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/distribution/team/page.tsx 23d777c7e09fdfa0a97731dd169f4bc0bd1eb421448fdaa7de594960d62e0aad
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
// input: apps/web/app/(main)/earnings/page.tsx 30833050c59551db4937e04576b3ee866cd2905659cc052501ee45a96a8ddf25
// input: apps/web/app/(main)/edu-ai/aigc-tools/page.tsx 08960ef8cee6d7a38852d112e723ab11c2a0bf3a21191d9da9dd0d9db49ff664
// input: apps/web/app/(main)/edu-ai/certification/page.tsx 7b57a8a5e0ba9c5bdbda42f701abbe82b8e2557363f8b6741d00c8d17b43a07d
// input: apps/web/app/(main)/edu-ai/courses/page.tsx fbff55eb90593cfb752f52092654793fab92622ac9bfb8a34513ac45c67e232d
// input: apps/web/app/(main)/edu-ai/map/page.tsx 15480eae75ddb293a8370993b1f248c13b2294341441fe77918138a80e248408
// input: apps/web/app/(main)/edu-ai/marking/page.tsx 5bb9d31e59d9f049f929a713f3f786addebe87f8905ea236848322f08283b922
// input: apps/web/app/(main)/edu-ai/outbound/page.tsx 205826ff80fe18081cd87af9371b7229649a088252178f9040e113809a5ca174
// input: apps/web/app/(main)/edu-ai/policy/page.tsx 60eb2a357dd3fd69a8f08188385d296e0f1a358db134ed093e9696067851003e
// input: apps/web/app/(main)/edu-ai/tbox/page.tsx 37a2cdac262eb55dbcffdb05a950422e3b402e32705429d7beaa37e5965dbac3
// input: apps/web/app/(main)/edu-ai/video-compose/page.tsx 6a8fd2cf5deb40f163dfc0b5ecf02cad23306ed3dfb9679a26c966cd95976d1f
// input: apps/web/app/(main)/edu-ai/voice/page.tsx 0fa8917a68b99dac59f5a0a990ad1b9d46301488160646972ddec6f3361019c0
// input: apps/web/app/(main)/edu/attendance/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/courses/[id]/learn/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/edu/edu-management/attendance/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/enrollment/page.tsx 8567c9ef210e6dd75c4c723ab571d57e136b91fc505c15045e2661ef3b0c69c3
// input: apps/web/app/(main)/edu/edu-management/finance/page.tsx e8052abe8cb2c84d1c94d686b5ef309da78f51903598d27611047eb509164af5
// input: apps/web/app/(main)/edu/edu-management/grades/page.tsx 61105889a152f9face06910aeb61dbbf8c75273b805d0be0d8b2284860509d7b
// input: apps/web/app/(main)/edu/edu-management/grades/trend/[studentId]/page.tsx c3ee9b429ddb39705c8758d8fa9055f544d881ffb04ceb18cb7e6ccc6389f227
// input: apps/web/app/(main)/edu/edu-management/history/page.tsx 0615ad92f5fa626e7adc275e8cf18e2df4e17609f5158fd1967a3b91a656b29b
// input: apps/web/app/(main)/edu/edu-management/homework/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/meal/page.tsx 46dda82d84cd4ef06e764d5958224c338a8c987b07fc2227f562627545f8bda7
// input: apps/web/app/(main)/edu/edu-management/procurement/page.tsx 41e741db565702650780fbfbba34ee1b4e22e5fbe5cb12ad2971bb62137df4df
// input: apps/web/app/(main)/edu/edu-management/schedule/page.tsx b098a7aba38044ab1de4ddd5750b9e5b52da736a5598c8e13f0c42dfc11f4469
// input: apps/web/app/(main)/edu/edu-management/scheduling/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/study-plan/page.tsx a694a3bcf917afe21dab9bf015fcc45374464695a31d9812080d144a00503899
// input: apps/web/app/(main)/edu/parent/bind/page.tsx b0bbc1b66b2a56e930b5b180d3bb59f90150bf557ab193d09e8d895e0f007c61
// input: apps/web/app/(main)/edu/parent/page.tsx ec871cbfb564013ca6d9b2aa7620c06cda4a63ec38e816ab6b9605c4434609a9
// input: apps/web/app/(main)/edu/progress/page.tsx ff3b3888b625220a865ceac89b681a863a269cd7c2f54b5860a4ab0708d90bfa
// input: apps/web/app/(main)/edu/qa/page.tsx 4dc93f6497fe579d79bfa0f2daff2edcfe0dd6632e3fcf97f9d249df2cb57a96
// input: apps/web/app/(main)/edu/schedule/page.tsx 78c70ce78a865ba8e8b8cc4e93787194eed12669e47d1783a64260fe537ac724
// input: apps/web/app/(main)/edu/shop/page.tsx 96bc6f106b048521d7f067b163210c283ad69e148d5a5445f2a5bd17c8289779
// input: apps/web/app/(main)/en/use-cases/ai-design/page.tsx 479c219ac9a94a8f019faea5c33f60ffc965c31e140a50c41cfeb8a1e16b36c3
// input: apps/web/app/(main)/en/use-cases/ai-edu/page.tsx f79bb9aa50d4349caf303f9db522d2f8178ee08a723cbccdf33c7c9e32dfca08
// input: apps/web/app/(main)/en/use-cases/ai-marketing/page.tsx 3926176053beda3e88d658827f53be56834cc91d2d60fede26a840e4f5e78675
// input: apps/web/app/(main)/en/use-cases/ai-research/page.tsx 6edee2b606a5aa827641450947bff8add8ec6a600fc1637ad5a4e6285b0ec210
// input: apps/web/app/(main)/en/use-cases/ai-translation/page.tsx b0cd0bc42dd25f2f61405522ad1ba19c60362ecf67ae7ac30e3624e15e220c6c
// input: apps/web/app/(main)/enterprise/inquiry/page.tsx ef93e43aaa2f0690b23ff61610ffad21a45dd78e364fdc609f51c67c15f91dfd
// input: apps/web/app/(main)/enterprise/page.tsx 762e591ed44e934af31884795da51764bdc56f32ede16ecdeecda1d3a654bcaa
// input: apps/web/app/(main)/exam/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/exam/[id]/result/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/exam/page.tsx 899343df1c9eb2c7a295c4ed39abe6dcd3b85013447c49f13d88a5d5bc9e5d1e
// input: apps/web/app/(main)/exam/wrong-questions/page.tsx afff0d14dc4238cbbe60f6b2a3d13cc6a03d972fe288353b1d5bc0db5e29d3a7
// input: apps/web/app/(main)/faq/page.tsx 5fad33a4eafa13bd5caac018bc72a6de2646d0f3f38af25702c132b038f42d5e
// input: apps/web/app/(main)/favorites/page.tsx 151c24506f9593e3b5336d5e3ebe13ed8949fbb33005edc38df8559508cec854
// input: apps/web/app/(main)/feature-center/agents/page.tsx 2bc49de15b41a0f4dbcf64aa0a7985df1fdd261b17481486a1053fa928c93fa0
// input: apps/web/app/(main)/feature-center/apis/page.tsx 24981d0c39572a31a930fea01a8efa5d256affc290e175c7e8de37b7bb83f207
// input: apps/web/app/(main)/feature-center/documents/page.tsx e3d69ca3a823120f0ebc4f32b7b4aaea52dcf10c926fc08e19f3596f82e04dbf
// input: apps/web/app/(main)/feature-center/page.tsx bd75c2fbfbf8550618be341c09c908ff02f22ac68102527fb912d60fff739337
// input: apps/web/app/(main)/feature-center/sdks/page.tsx 80a7e31acf24e438d7b2e647e9a0cec96e46cafc47b48e894e95d403cec87f43
// input: apps/web/app/(main)/feedback/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/feedback/page.tsx b01a470643c140dc3e92aaa5ddc182d9728ac80cd9f841c58c8ef63e3eda6083
// input: apps/web/app/(main)/figma-import/page.tsx c6acc99593987f512b8a53293a05d5f9ac68d6b3d9a3108b0d108da2ce651548
// input: apps/web/app/(main)/finance-accounting/page.tsx baef34554d9a2198dd74d615d6dd6c3b1c27b9789c8535fa22ec8ec65e8c9bda
// input: apps/web/app/(main)/finance-ai/page.tsx 432fb7a2ae5fc7198e0fc434f43c090c7f2ba1181c896e7bb173be9d68d1b8fb
// input: apps/web/app/(main)/following/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/forge/page.tsx 939d1449f90dac1c53e58a71c0cb6cabe72fb833ad085694dd8e76c3d2d7f658
// input: apps/web/app/(main)/free-ai/page.tsx de2907f2cfaad64da303f1ecca412a2f86dfd7a5674192004a0c26490cc13ffa
// input: apps/web/app/(main)/fund-data/page.tsx 818263273fdf4cee2a3f84b6c612f5f5f41f883719a796e019bf3cb756558369
// input: apps/web/app/(main)/groups/page.tsx b4d9c6e7b382d10d9ea517083c8e619ce2a4fc7950f6117230e6b4d09cb2b10b
// input: apps/web/app/(main)/help/[slug]/page.tsx d5edce4d9fea817d0ef01c52d6cabc276d819f463e3d377e7b52aa60f3301da8
// input: apps/web/app/(main)/help/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/hooks/page.tsx 7dec5e5a942f0f578e872e65a0221ad9c22343abc54e64744c2fcba47168961e
// input: apps/web/app/(main)/hospital/page.tsx b1070383ae7b1d0a64e9653f1445b714c0ed23e5d947ae877ade5a4b1c02d919
// input: apps/web/app/(main)/hr/my-attendance/page.tsx 56797b890c119423af7081685b5b1a83881bd1c2b1fd9c2fd5438bf5ab487fbb
// input: apps/web/app/(main)/hr/my-expense/page.tsx a0451e3cd3c65e664911e0a8cb0c130b904858b90afe2af7699713f1bfaaaf24
// input: apps/web/app/(main)/hr/my-leave/page.tsx fb054e65c3c0e36c9c3543674205704d1a473bcbe53dfe149e9578ba6372c3ab
// input: apps/web/app/(main)/hr/my-payroll/page.tsx c125c2e69e4daf4af5c351f2caceefff16825f3442beb0538c14cab693c2026a
// input: apps/web/app/(main)/hr/my-perf/page.tsx d4d2f5832b261fabdafb61086a23ea87654eef71ba399cb818404f3210140bbc
// input: apps/web/app/(main)/hr/my-training/page.tsx 6f17fbb39b46757253e066427e5340e3289d8382b3522e4dc3a2a11652415793
// input: apps/web/app/(main)/image-gen/favorites/page.tsx 50f446432aeec17217f8a0a87db712f60e4d388f07ac4910ce039e19556f8f42
// input: apps/web/app/(main)/image-gen/gallery/page.tsx 26218f333efc77609b5325d3bff8bc2e241740aadbb615bd49a3e2f5273e4ef5
// input: apps/web/app/(main)/image-gen/history/page.tsx d74a1d39044be18624dc4b2e395e8057ec80ad1af856419f264e8405d4429953
// input: apps/web/app/(main)/image-gen/page.tsx 375effc3fa6602c161d201aaccf87ee13869416b06bc3f876875a7dad41f2537
// input: apps/web/app/(main)/image-gen/templates/page.tsx dca1432d0407b72cbf597c936b7d3132af8bd1fab2729d0178ae4116704cf4e6
// input: apps/web/app/(main)/invitations/page.tsx b241e79527bb7b09149c9e18eb28c81eb97955fdd279d4f2c0fc41a13c7e7a94
// input: apps/web/app/(main)/ja/use-cases/ai-design/page.tsx 82d1a13b8e68ebaa48f04a4efd1108cdde7c90d3c89d778434859291302f838f
// input: apps/web/app/(main)/ja/use-cases/ai-edu/page.tsx 8dc6035fccc366de65cccbffa81ca96cacc8f8207e1d9db6c005951c0620d291
// input: apps/web/app/(main)/ja/use-cases/ai-marketing/page.tsx b073c6972fd6ddd890ac8e2a1ef356d0547e91b5827e728170707669a3f57595
// input: apps/web/app/(main)/ja/use-cases/ai-research/page.tsx 8e90da9a001e8c2f21c4a96337431e48e050704769bc3ff92fb9ecd8c6045203
// input: apps/web/app/(main)/ja/use-cases/ai-translation/page.tsx 58c8f56053ce74d2ed6aba255a6840c4890b17f21add0495b64dbfe21cdd356c
// input: apps/web/app/(main)/knowledge-base/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/knowledge-base/edit/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/knowledge-base/edit/page.tsx 7c7c7b02abba3a7e775127e103ee15f5e01d1bd0cae3a27afbb535bc3a0bbc4f
// input: apps/web/app/(main)/knowledge-base/page.tsx 0f7449c2a6ae1147222048072888a0e1825c1e01a7dabea8948f877ae8dfa513
// input: apps/web/app/(main)/knowledge-base/search/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/knowledge-cards/page.tsx ab3c83a633762b0bc7e8dee0b24bc6610e0c54b1f2586037929f4c36a3068a84
// input: apps/web/app/(main)/knowledge-graph/page.tsx dafc13defd7ac025856f2a3628db11c346e5184bbbddbb14e3db17e22f61c389
// input: apps/web/app/(main)/knowledge-rag/[id]/chunks/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/knowledge-rag/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/knowledge-rag/manage/page.tsx 717592e4a58aba07f4b8e60631e51b07a008d7688787b5125cce5f75ff552bcd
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
// input: apps/web/app/(main)/learn/review/page.tsx ca577d61774e374c374bc7cda3ac1359d3ffbc73b58ab21dca268254ee8701f3
// input: apps/web/app/(main)/learn/topic/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/learn/topic/page.tsx 7f307711c034e9d8c14fd6e520ff0441adbd3223390cfe9d9bdcf0f8e2847003
// input: apps/web/app/(main)/lecturers/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/lecturers/page.tsx b55e310cb75668593136fe2776f498e8455700227210d9a3fce3122e790fac2f
// input: apps/web/app/(main)/legal/service-specific-terms/page.tsx 32c70ee8c0eb93916118c1cb67050a766c32f0ae86b703afb2ebaf2a5c51e187
// input: apps/web/app/(main)/legal/supported-regions/page.tsx 69e4af9dda1fb56fa42e007caac458a15fd3d5390560f332b12377cb4769303d
// input: apps/web/app/(main)/legal/terms/page.tsx b4536b1cdb949410cdbb8601c615bb979693f50b7c6eb60b275001dadc35cc3a
// input: apps/web/app/(main)/legal/usage-policy/page.tsx 5ee054547344e87d802681d3e6703ae483712e0bc179e734d7383e66aa13f6b4
// input: apps/web/app/(main)/letters/page.tsx 831c304bd2e262879a91f315ec9bd0921d07d712ebfd5328ce1b68b8432c74ab
// input: apps/web/app/(main)/live/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/live/[id]/play/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/live/host/page.tsx 5096315f644ddb2120746d7edf550113d1db57df142b1a24dbfd73f64a3a5662
// input: apps/web/app/(main)/live/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/master/approvals/page.tsx 2d89a8fd2a3dcdb708b6f1e99e132b7d6071ffa3da30f64ccc2ec7925046163a
// input: apps/web/app/(main)/master/page.tsx 299ae5cd351f4ced58acbbc1d3e8c8ff562180b0b8256e0419885d07ad327513
// input: apps/web/app/(main)/mcp-projects/page.tsx 4452f14ab9b442f2061f63d19e3a44ae3753fd48d97464a27268c125ad914130
// input: apps/web/app/(main)/mcp-store/page.tsx a9ef11efcf47ec94485b2a63819f8926d97504565de51988b43faba068b3652e
// input: apps/web/app/(main)/media-tasks/page.tsx 216b633fbe63ab113a8654f9fd4bee4fce8923ea2c5b40627327c2472c75ef95
// input: apps/web/app/(main)/member/addresses/page.tsx 6178385b6a9e7fcd3ccc7e36eb6c17f5c04666fa34552a9a4165ca5a938c0555
// input: apps/web/app/(main)/member/coupons/page.tsx 9e8d47e95d3b5bcf7cab7788ab6593a10d3aa66d799f73139807ffbd8b4eb613
// input: apps/web/app/(main)/member/exam/record/page.tsx 139b52a6bc7297eca3884d4bc5df76fcc9cda1098a0eba30dcb3c24f2bc247ec
// input: apps/web/app/(main)/member/exam/sign-up/page.tsx 0d4f315b4f7aa3aecd1e6e5cb59010624d1f04b43d6560450a80313d5cc028be
// input: apps/web/app/(main)/member/history/page.tsx ea0e0c69d51c3940d9b5726599b4962e9461fa932bf6a0078d7f40eb78a9872e
// input: apps/web/app/(main)/members/page.tsx b7dd43ecbce9f752cf1227a753a6763dbc61827cb3b02129fb371557478b2c8a
// input: apps/web/app/(main)/memory/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/memory/new/page.tsx 6dad5093855c728f8bf8504d2fb6f95df2826beeaa9bc543446c1f54a2485949
// input: apps/web/app/(main)/memory/page.tsx f6f48d191fac525bfe620b541d0694ca26fd0bf857fc351fc793c1fd357641ff
// input: apps/web/app/(main)/memory/scope/[scope]/page.tsx 45f24d792297b6925101e7a984e03b50505013ccb6531401ff801a5c4d6783f1
// input: apps/web/app/(main)/mobile-dashboard/page.tsx f842ccb24512e07fcec014c94c08af18d0eeb34b699579956b0202688479c55d
// input: apps/web/app/(main)/models/channels/page.tsx 11ba9242bbc3d6f729a9d740170b5322e77c7f9ccc9029327ad1e288fe3939e5
// input: apps/web/app/(main)/models/contact/page.tsx a9de0ff3d0758f63abbaafdb2dc69b8dc8215567c375b35ed4f0447e22933e60
// input: apps/web/app/(main)/models/eval/page.tsx 3cf1c9cba2697a6813800cc7995fe1c66ef78988083c67b0af8630bd386fc6d2
// input: apps/web/app/(main)/models/openclaw/page.tsx 407e8022ea8451aa5b655571bc103b72c2d54ab1eb238e4be9e1cad20e24ce96
// input: apps/web/app/(main)/models/page.tsx 10de500379fd5a5f274e3df5adc9fc65afe14f596be21e715444cd0793e2aa7e
// input: apps/web/app/(main)/models/prompts/page.tsx 519c7de974a2d39c0aec03b90b7ea1556ebad6a11948be847831c4d2f277ac0d
// input: apps/web/app/(main)/models/trajectory/page.tsx 08303397f02124333ba10ea10221ed79cc3a1e6b1807a533abcb138c514d1e36
// input: apps/web/app/(main)/models/usage/page.tsx aa7d9f2151c4cf1eeb1f5f6f6742f95c93987ddc79aa4c2baea3de10f9b9ffbb
// input: apps/web/app/(main)/news/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/ai-news/page.tsx b47865a55957f144895ca4195c8c1735ae01ad3430106023b19d4348e6f2dec4
// input: apps/web/app/(main)/news/ai-world/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/ai-world/create/page.tsx 86075ecaef19ac025c3f8c6b54aa9439e46c96be4562a5b5a89b4fc9ab3dd2c9
// input: apps/web/app/(main)/news/ai-world/edit/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/ai-world/favorites/page.tsx 8f00c7184b3be628b3b6c08f2057d2bb88d738000d161a46104b9324fbbead45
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
// input: apps/web/app/(main)/notifications/page.tsx 464d3d5e65510167df2c33a665f6cfccdeceb893feee95289e8fca400161663c
// input: apps/web/app/(main)/oauth/authorize/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/oauth/my-authorized/page.tsx 72bd93e7820153921a29b016fadaf89e4af782de0adbdf4e5bf349bcd21b7f81
// input: apps/web/app/(main)/oauth/platform/page.tsx 77ac7b896b820fe09ce4e79ebda378d1058e4f03ac900671d70baa501769c4f6
// input: apps/web/app/(main)/onboarding/page.tsx e08b37819397cbcfc2e8513ddacca3ed72886ea9124bae18adb42d1f4a8ae932
// input: apps/web/app/(main)/openclaw/page.tsx 07e8d671e0dfceec7cb125b9c1f81904e9c4a4f293c8fd3cdc800960ab1b2c3a
// input: apps/web/app/(main)/orchestration/page.tsx 4278c9f1c2bae1543879c550583cee1140796c19805a1e73ea24ee93d58a0cd7
// input: apps/web/app/(main)/orders/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/orders/page.tsx 653930cc94ec3019acd05b0f11c534ead108c08e0fe8b887888af22b4edf3df3
// input: apps/web/app/(main)/p/[artifactId]/page.tsx 425d5e9cdf0d6f782d9cf9d5348d7e026fddb803260b133ec1b3064a35210cba
// input: apps/web/app/(main)/personas/page.tsx 7e52b917696e41aff9a1cd9b055ca40a0b45074acf7dc5aaac1483699b61d01f
// input: apps/web/app/(main)/plan/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/plan/new/page.tsx 92d2682b4633ed92222e769af44df75a271aba4254d67a0b6abc1bb5e85b5bd2
// input: apps/web/app/(main)/plan/page.tsx e7e5a55e2004d24e346547aca2c6cb643b4a9cf4a3395d8a36e67d5e49211f4a
// input: apps/web/app/(main)/playground/page.tsx 8d6d70f445a38e2e17b780a63a6cc354a3aed719a3222ee744a6c1c92f40dc4d
// input: apps/web/app/(main)/plugins/page.tsx 70db38777460fd38bb09b81fb8c84060a6ff146c050cc4c30ab05c7048f2f264
// input: apps/web/app/(main)/pricing/page.tsx 5e5dea890556bdabeda37bcb60beac95f87c99dd370b9e4cadf1be636f7d6755
// input: apps/web/app/(main)/products/page.tsx c2d683f44fe1bdd7ee3fefc13ffb2fc845fa65d3a6df6c647c478fd6dfbf522e
// input: apps/web/app/(main)/publish/account-pool/page.tsx 0ce00ec3312ad4d02cb843a8ecab5cb37c118d5c282af04578d3a0dd77d8dc0f
// input: apps/web/app/(main)/publish/accounts/page.tsx 83526df9bd5c9a3aa80ec5000ff1364155ef75121da3be56f0ca8e69f6bab582
// input: apps/web/app/(main)/publish/ai-draft/page.tsx 82592ebeb08e8993a4b5554b62f069decd886bc434ca8fd56af170e040c8f635
// input: apps/web/app/(main)/publish/analytics/page.tsx fca9011bed7e4bbc21dbe22bf927c8b34955cb5caa80b9bf7337b8b14ab09da3
// input: apps/web/app/(main)/publish/calendar/page.tsx 760a55bb7577aadf185dd05f73c237cd53d40db6529acf33767ad3a530f73178
// input: apps/web/app/(main)/publish/history/page.tsx 22f13755162c58f1bca00222e540352edb05d8d030a69b60e3e3d1d81a912c55
// input: apps/web/app/(main)/publish/monitor/page.tsx 98a03b670fcfaee7e9c1de4a1bb00b4e23cc27e7287626d593170815682d7414
// input: apps/web/app/(main)/publish/new/page.tsx 857dd155084fd2abf6b3e4129c4dcdd7d8702d730de5728a5718d612f7ac5953
// input: apps/web/app/(main)/publish/workspace/page.tsx 8138f5a235094bab976a2ded00e37956bf83bcad8023840c8ec51222b5e0bde7
// input: apps/web/app/(main)/purchase/page.tsx 9b9037ab03cbfdad16c70fbc52f51f7030a69d6b495c8eeb7b35eb5fe0765d5d
// input: apps/web/app/(main)/ranking/page.tsx 0f6218843d9700d5273604c9e4f818231c2ff3e0c74e07483fbea46850368f3c
// input: apps/web/app/(main)/rea-capabilities/page.tsx 8bc705c4681c65f5d11dcb2af615f13ea99d2787a82241cf8e75aa5c58456d17
// input: apps/web/app/(main)/recruitment/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/recruitment/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/refund/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/refund/page.tsx dad8eb2a328aba3b43a18d3dff6ee8e96185944f4bd4ca940735f311d5fd0f45
// input: apps/web/app/(main)/registry/page.tsx e8049c8dcd7cd5136268f7b267ed8d416964f7a6d0200486451a5b85d2ba250d
// input: apps/web/app/(main)/remote-terminal/page.tsx ee8094697ac3ce3cad15d3eb5341396b30ad5ac71bd7b1018d016894307666c3
// input: apps/web/app/(main)/remote/page.tsx 36f7315b9e14b27f7d033ce2cbeaa1dd491c23658d77615e2042a420121134bc
// input: apps/web/app/(main)/repo-wiki/page.tsx 61fd0eda2e427e8d0177fa0cc32bd31a05645aa96f8b9b3dc1fe2c284c93136b
// input: apps/web/app/(main)/resources/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/resources/affiliates/page.tsx 328a1d143d0a5cfb197748ca15940ceac786a31ad6d511f0bac8caf1ba7cfd3e
// input: apps/web/app/(main)/resources/edit/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/resources/page.tsx 538c5859c029e2a1ef557e960e023c191459b851ee582c18502835e03169a0eb
// input: apps/web/app/(main)/rules/page.tsx e8e317da7b0d071e47801e93643768ce86ada82117db965915294c3ce60bee41
// input: apps/web/app/(main)/s/[code]/[[...pagePath]]/page.tsx f2faa58dee17e642711bc6a249c8d6e7e8f6b5bd497ed8798a2b6cf71e39c0e7
// input: apps/web/app/(main)/sag2/page.tsx 47443f3ded2516cda882b645c5a21d657279a29f029ee8a4fa283ce6ebd21628
// input: apps/web/app/(main)/schedule/page.tsx 35c850bddffdc5faa55a867fffd90c05c2703e3cbce4c4cee1c629d6a158618b
// input: apps/web/app/(main)/search/history/page.tsx 492f273c6e2ead19baae3986a62546ebfc8ea735f4a076bc305929ef2663a61f
// input: apps/web/app/(main)/search/page.tsx f14bc1ea83761837e9e0815dc1b5a6188758ccf116b5b92de1378223fd23317f
// input: apps/web/app/(main)/self-media/koubo/page.tsx 4025c4bc0f3149a7e7a1907a6e371509ee356d6a2a708fb38904b9b5fc480a23
// input: apps/web/app/(main)/self-media/wechat/page.tsx 4fc4c9ea5c487dd4681fe488c9b8d2873488dad5631effa37a831c90a1e0ee1b
// input: apps/web/app/(main)/services/page.tsx b54ca5c46d6700ea0fd78c5cac5efde5d04098a2be51feba7d745667d6dc7c8b
// input: apps/web/app/(main)/settings/account-deletion/page.tsx 588700aa82065227f9851310ae40c137157177faf2cfb4d326378bb7f37898fd
// input: apps/web/app/(main)/settings/agent-security/page.tsx c91b4c562a7cfd13f9f5036a8acfda971fb6dedcc574b5c675cf43e19e4e2598
// input: apps/web/app/(main)/settings/api-keys/page.tsx 57445d6118f4572c60492074166b684c5a9198415ec4cb547e5233a557ebbc23
// input: apps/web/app/(main)/settings/authorizations/page.tsx 2381ad45fa09e3acd279da772b02fe5a8aa46ec877225c63fea7e187fb08a90f
// input: apps/web/app/(main)/settings/billing/page.tsx 5b7d18b107d29695eb2bc738cc63f5f8a02f54ceb81d0c33e8186e6ba66bc9df
// input: apps/web/app/(main)/settings/connected-accounts/page.tsx 54a57598ec5ff42e9a52da694dc4a549a0c8e44c831d59e2ea52fd66e28e6564
// input: apps/web/app/(main)/settings/data-export/page.tsx 68169134ee7ba397f62457497c3691a53f130e67d28e828ad7b302ec1aa7bbcc
// input: apps/web/app/(main)/settings/data-rights/page.tsx d98118d9aa0ecc779dae9d7ac2c7cea5a18155dee5a4efd2241e22da2b9527b1
// input: apps/web/app/(main)/settings/devices/page.tsx 1206a7074194088df1d3cc36e4c87d357efd74670b2a5add878cda1c7fee7893
// input: apps/web/app/(main)/settings/gateway/page.tsx 9a4af6b9d0326cb5f4932d490e29c44bfe79fe6a8ba8c148c3e972e74a8c9807
// input: apps/web/app/(main)/settings/icp-record/page.tsx 6524629dc5a9d07d534922c7c447a7ad8e5f18f3fcb2540fe5a81bc69c287d4e
// input: apps/web/app/(main)/settings/import/page.tsx 4d0f0a8eba0069437a520196c558cfe01264d97161043c4738121e26d2b08980
// input: apps/web/app/(main)/settings/llm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/settings/login-security/page.tsx 23c872f851a9a14e69fec1c4510bdebab5d73db6fc5a99fc6dfe65cc9974477c
// input: apps/web/app/(main)/settings/model-record/page.tsx 488b25e709273e8adaafb8b163a3871bfd8748ebf343a2b2b30c89a8a5d7156e
// input: apps/web/app/(main)/settings/notifications/page.tsx a2e6c91c6f0c2bac86923d9c3cbd5eb00b4b631c667a873e9bf77a3d48ece8b2
// input: apps/web/app/(main)/settings/page.tsx 6bf0c6195f8703cc841b88a509bb039e59f6c3283bad04816cad7129c8bd754a
// input: apps/web/app/(main)/settings/preferences/page.tsx dac500fd3146c35ad5699d5167c16ed94b60fd8584d3b234627f1e57980efaaa
// input: apps/web/app/(main)/settings/privacy/page.tsx c0cdd548fe183cb7cdd242ce147de153d632ce6f1ef748f1d49f28ada8860fda
// input: apps/web/app/(main)/settings/security-log/page.tsx 9f107e7b7ecb0448d2c26090a5f716beaaa0d060b8041ff686b40a1f16939a3d
// input: apps/web/app/(main)/settings/tenant-apps/page.tsx 805d7fa445e38b1d33e20a74977a04375a44e7b12580700d6bf8dfae742ece81
// input: apps/web/app/(main)/skills/market/earnings/page.tsx e371d1c437a6c751148d8b340b3f948089f14f40dc9be59fd6de5ded832b6359
// input: apps/web/app/(main)/skills/market/page.tsx 5103e439cfe7c1ca45771f31aee6db2642d127ad1b2d4367d1cccf11a36b2a84
// input: apps/web/app/(main)/skills/market/purchases/page.tsx f71de54a6a5293415519be1ead90f02af6c7f9f8358c28f8e733aa96adbb2a47
// input: apps/web/app/(main)/spec/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/spec/generate/page.tsx 5822e6a80ec88251d71a200b2221a659be64cd51caff8243e7b9d218c39d6898
// input: apps/web/app/(main)/spec/page.tsx ae668c13c44d063a808e09ed0ece35eb7d8ed1e369224e7e15129863c76ff66b
// input: apps/web/app/(main)/spec/templates/page.tsx d3e75062c9f1874bf21a511eef1119a52439a710d6e2b65a588763c4d513c275
// input: apps/web/app/(main)/sponsor/page.tsx 68880f94f6ba6021dd6f4353d3fd40a8b20ed6a6fa2dd24738f63b42aa01a3cd
// input: apps/web/app/(main)/stock/page.tsx c8f5d6e41afe1b91000fa46969208b0df14fa536e934be404e3c202e9dff7c4e
// input: apps/web/app/(main)/student/certificates/page.tsx 4da51edff23f399f4ca3daf054984bb9b4927cd2f089ebb44f04493bf3ce90a5
// input: apps/web/app/(main)/student/my-articles/page.tsx 4cd205ccfbbc315d62b9f592c6b7d1c1b0c38debbb29146f3c86b39537817dc3
// input: apps/web/app/(main)/student/my-asks/page.tsx 8526bf2ca2e17d88af96d999c845bb32cb0048f819f74da436583fef55462199
// input: apps/web/app/(main)/student/my-circles/page.tsx 2232dda04ea472454e375459516ced25588e409143edde375a2859af78b2890b
// input: apps/web/app/(main)/student/my-lessons/page.tsx d0c9fd0241f013c1763833374e5eda2d509605e5b8563d26c5af95578df7843f
// input: apps/web/app/(main)/student/my-resources/page.tsx 1dc2b79fdcf4db7e184c9c52bc16f1e5c91054469a5783b6ed6425916652a719
// input: apps/web/app/(main)/student/notes/page.tsx ec33b5bd8463bb58a33a37fead3a0cd961cfa335d77cd4aec8efc24d683ef361
// input: apps/web/app/(main)/student/offline-records/page.tsx b59277db87cea83ee461790a5d16d253adc00ee589db88942db4ec9dd8615a9f
// input: apps/web/app/(main)/student/page.tsx 0e5731f8c109634e2bb7d357ff465ea93a128c914d061b993d138ce7b492600b
// input: apps/web/app/(main)/student/papers/page.tsx 72112f37e9f9b3424f5835124ce31b47fc30bd812d397d588c6abd5d4b89d92f
// input: apps/web/app/(main)/subagents/detail/page.tsx 984254f7629aa023a7c03c41296bd1170dd8a986e7d14635b8beb70d4b844a35
// input: apps/web/app/(main)/subagents/dispatch/page.tsx 7d0c245c228a3b45f0e2121930c77fc483db0d10b6ce23f60dce559b28202af5
// input: apps/web/app/(main)/subagents/page.tsx 2b7fc146f940007c8034346aa6a78fe09781c6329837a225015d70e29d0467a6
// input: apps/web/app/(main)/subagents/topology/page.tsx a8ad0c9d05cd458769053aee3a262e71b552362ef168940767c5fae1a7dd63b8
// input: apps/web/app/(main)/subscriptions/page.tsx cb0d9dad5f97c507ebb53e3fde7af445b08edc406cdddff5ffb9813464c5ad06
// input: apps/web/app/(main)/super-agent/page.tsx 68633e134cdc500ab67ef7db58c75e9fe81019536ef567a62b895966ed9b5501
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
// input: apps/web/app/(main)/traders/page.tsx f5122714297de74dfa7911bab157cb8eb9d9cb6d02b521a7b6b7dfe6d289f5ae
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
// input: apps/web/app/(main)/user/profile/page.tsx 3abb623276a5afb1d01bcb91068660ab107252abcac1fcd502cf8ba7d999ecc7
// input: apps/web/app/(main)/user/qr-code/page.tsx ca1d02c46829c0e7b434f3d1ba0e8fe4b6fe6ead97634d1d1d3651a2cf6ffcc3
// input: apps/web/app/(main)/user/realname/page.tsx 534a5f80d36047c7b1263efa1f84d434693d07b172e30f0a1ac6b056f8b4504a
// input: apps/web/app/(main)/user/sign-up/page.tsx 11b6b680c205a131b4f813e4bfa5bd51c568a05692f1bf89913232656f6f0ec7
// input: apps/web/app/(main)/vip/details/page.tsx d4a663c1f7dff816a226cba08b4ed2c393d72f536433c3f3947f7ab71de61e9e
// input: apps/web/app/(main)/vip/enterprise/page.tsx d4677c6733719686c1573f5678c72dd6906ddfebab9239016cf8f8003151733b
// input: apps/web/app/(main)/vip/license/page.tsx 1833886c3723f477b6dadd5216a51aec67525b8812d20a2f41266bea53007e0d
// input: apps/web/app/(main)/vip/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/vip/referral/page.tsx 2179f086bbefe1afe593f6616b66a9bdc1651c37fda5c0a57261d2133bd2871d
// input: apps/web/app/(main)/vip/refund/page.tsx 370a35008f2e7725fc536d4e88c3846e998d2fde4545b2e7b853037fbf63fe10
// input: apps/web/app/(main)/voices/page.tsx b9eba5b74277ca500531ac419cd7a8dc8e487fe07744493124debd42fd0f4dc7
// input: apps/web/app/(main)/web-tools/page.tsx 2b20844f271b24de2d29051d268ae8fbb65d01343fe78676b0e0e0262f13d67e
// input: apps/web/app/(main)/workflows/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/workflows/instances/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/workflows/page.tsx e0a788476265d64b8308ec9e2dbe7f7779355949c4db57cbcd9cc3ff76d21ead
// input: apps/web/app/(main)/workspace/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/workspace/page.tsx ebf5664a1c946b5b93226a6b08c1744a9a77ae7df48e5fe25b31626487d6c255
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
// input: apps/web/app/status/page.tsx ed2f6209b5b45ee1f9aeb5e016d87225e59b3442c29e00b96724542c0e67b2aa
// skipped: excludedTopSegments(sso|h5|api)=9 pages; duplicatePaths(保留先扫描到的)=0
// generatedAt: 2026-12-22T19:14:40.662Z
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

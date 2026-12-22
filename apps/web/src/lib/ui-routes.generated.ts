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
// sourceCommit: b23af8ffa347526b64e3c0a5267e9d07578a5977
// inputsSha256: 60d5878787f633e0159e1f9c1aad8cbec3714aed543d8d634041167e8ad0e29a
// input: apps/web/app/(auth)/apple/callback/page.tsx 89fcde351942f1e6cd19e976c3fec39222e80a77396a1d413d16f450d9f95cd8
// input: apps/web/app/(auth)/callback/page.tsx 5c520fe4b95ed2f55bc6ec9b171f5cdd1deab6834238931021082337e3fc26dd
// input: apps/web/app/(auth)/forgot-password/page.tsx ebf3e4b50c09d9871131b9fbdc5cddb79c0f9c73bc5775c5ce56dd08a0fa2443
// input: apps/web/app/(auth)/google/callback/page.tsx 778afef2ebe7dc574ecbccd2167821beeceafc85382cc082b3f6786d2c6b75be
// input: apps/web/app/(float)/company-float/page.tsx 1515b9021bc311a061e16918b71166f58fb35c5a26f96ee554f4c64e5f095adc
// input: apps/web/app/(float)/master-float/page.tsx db75ed5d8a949fb42faac4bbed14c257ed30bcac8ff5216a858a34b22af45872
// input: apps/web/app/(main)/a2a/page.tsx 8522c39b392170f0205a1f3278bedc59980c77195780502d54b9f4cdb6d776cf
// input: apps/web/app/(main)/about/page.tsx e2c2819f124242e0d4e48cfb809c9e76fc2cf39369040d9f8ca6f60c45246666
// input: apps/web/app/(main)/account-pool/page.tsx 4d285eb6a2d41bff744e173f2a7fdc43eb37eb5fadde49b70bb16c06aa75e564
// input: apps/web/app/(main)/activities/[slug]/page.tsx d5edce4d9fea817d0ef01c52d6cabc276d819f463e3d377e7b52aa60f3301da8
// input: apps/web/app/(main)/activities/page.tsx 70eb0cd93301244a9e7d655abe1c6e940b88a44fb7dbeaefbbcff9a905dad661
// input: apps/web/app/(main)/admin/agent-rules/page.tsx 66696efaff6523cda467ddb154499af99420d1134ae8cb18d6cb7aaf96b62545
// input: apps/web/app/(main)/admin/agents/categories/page.tsx c59f6271ac4c398dac422017a797658b82808e68b129963c9af35b6bfd0c6ae0
// input: apps/web/app/(main)/admin/agents/examine/page.tsx 99250010cd6ec74b6256fb00d6321bf6fe1a4119e80566a7eb03d65cee755c0c
// input: apps/web/app/(main)/admin/agents/page.tsx c8834f6ec5fc107e2dba8244a32c540baab4fc0eeb5d2f66a3e7e0dfe0c48bcc
// input: apps/web/app/(main)/admin/agreements/page.tsx 1e03efcbd0e56db9cc61fc79c661c9505d41678d1546c262b1b68d2a0c81bc8f
// input: apps/web/app/(main)/admin/ai-cost/page.tsx d50e822b6225d7b14f2080c9f26adf2fe0fea57e17d0488ed57fb873381ec8e8
// input: apps/web/app/(main)/admin/ai-feed/page.tsx 86571cb059359892c6ed3771a0ab0ee15ae840fd565fd7244f6eb871cc23e74b
// input: apps/web/app/(main)/admin/ai-metrics/page.tsx f33337e4310dc1345a4ee22c038c487601b4325c6e4eb958c7053ae70eea9491
// input: apps/web/app/(main)/admin/ai-models/page.tsx 908a50207d83c01dd8c3619a6817200d4cc259d97606638ae19e231628c1ea68
// input: apps/web/app/(main)/admin/ai-skills/page.tsx 777cd72d41b76c4e7a783c569742a1709a6134b3010df3a2e9a1da9cf49c08f4
// input: apps/web/app/(main)/admin/ai-world/sites/page.tsx c712ced55ef25f411fba815edf7864109ab62a78e74bba85c5e3415d4fa82523
// input: apps/web/app/(main)/admin/announcements/page.tsx 325cd303a3ad69aa70e4fe665c6f71ec41dbb74f4a1d146606dc7086ce920bac
// input: apps/web/app/(main)/admin/articles/page.tsx 0e58ad6b4480395320d7a85c28ae4c63489684c9a82e93e375a27d43fd6394f0
// input: apps/web/app/(main)/admin/asks/page.tsx 9e9ae9fafa43e91a7f00c24da292bc9b946eee85ff5780707e7a000c4bfbb80b
// input: apps/web/app/(main)/admin/auth-user-vip/page.tsx 55438f01f4e3592233c67f0e99519562a9cfad05d4a00faece6e75696c71395b
// input: apps/web/app/(main)/admin/backend-health/page.tsx 11ec5d0bb4d53ed38f535403166b81bc39259617f5c1a5b8d9642d53d27ec205
// input: apps/web/app/(main)/admin/backup-jobs/page.tsx aa3afd6776a117643fca3573ff45e1e59c250c638773e1e8405adf8658e2c1cd
// input: apps/web/app/(main)/admin/behavior-analytics/page.tsx 857d4e7ec41dfe6377b0a24cff4e68d4530750c734325347f7e8a1e8af79d127
// input: apps/web/app/(main)/admin/behavior/page.tsx 48717e6daaef07476a9d023f20896dcb024ee8c1df6fcc117b8ccc9d7945d088
// input: apps/web/app/(main)/admin/bi-dashboard/page.tsx 9ffac97508d6afae9074240a34f11e3a4e09f29de4acb1903e5ffe2226608bad
// input: apps/web/app/(main)/admin/carousel/page.tsx 6bd992ff8533550a2ea76306b06b68441949bde164b87b74e254a6b71546c9a0
// input: apps/web/app/(main)/admin/channel-quota/page.tsx 561709c36cd5fb86062d916f8e0070da45829c8a0c6651e6bc2cd57458b7c342
// input: apps/web/app/(main)/admin/circles/dynamics/page.tsx 29e58bfb2d1dd3ce65a97f9c14f11c416265a5666f07874aaaf926ecc8de04e8
// input: apps/web/app/(main)/admin/circles/page.tsx 290d6969837c4f282438d495c90345cb6e64ecd64950b9b5a4df5e8e547f4bc3
// input: apps/web/app/(main)/admin/comment-logs/page.tsx b301a04337a9c0bdb1a85939c8b3ee6d67220884d8cbf771f4476989baba9d00
// input: apps/web/app/(main)/admin/comments/page.tsx dc5291d14b0972d48575a359670bea7c8bdc63c00e8970a44a7c25a21d842cda
// input: apps/web/app/(main)/admin/configs/page.tsx 5aad4fb7772451ed091dca2103773b78c860b0623fd7374c1a25876203c71cfa
// input: apps/web/app/(main)/admin/crew/[id]/page.tsx 0cb265cf2917bdf5ffcf0ef2ce1a49b6bef705a49958a57159cb48356ded129d
// input: apps/web/app/(main)/admin/customer-service/page.tsx d93c4862486236c1ccf24af37e1544a909aa4c96cf1d7a758cf2f59b1380e4a5
// input: apps/web/app/(main)/admin/demand-audit/[id]/page.tsx 0cb265cf2917bdf5ffcf0ef2ce1a49b6bef705a49958a57159cb48356ded129d
// input: apps/web/app/(main)/admin/demand-audit/page.tsx 705c8d1ae356a7e6c80ebb593df65e01b0d5fc70e01e022652065511094cd9f4
// input: apps/web/app/(main)/admin/demand-square/[id]/page.tsx 82495d848e1a2884e2cb3ac06bc1853bbdfb680ac9ae475919d832c25d497443
// input: apps/web/app/(main)/admin/distribution/orders/page.tsx d41ed378e580869565cff423843c290ee0ef438a03aef1822888df63e5d2f0cb
// input: apps/web/app/(main)/admin/distribution/page.tsx d90caf01513fc543afd35c66f1b50d8fbbe88c94a1b951e5e20b0132f558d65e
// input: apps/web/app/(main)/admin/distribution/rules/page.tsx a707438798ca420417043d13ce966f15e436cf02e67ab079b87052c7dda5bef0
// input: apps/web/app/(main)/admin/distribution/settlements/page.tsx 8ec1fcc4fd32e58c611f4ef41b9e389f6e084b93f7ef022af28381b10f80d465
// input: apps/web/app/(main)/admin/downloads/page.tsx 487a51bab7687484e77cf7f734c045db47ebe42d7297d84db64ecf10f18a1a02
// input: apps/web/app/(main)/admin/edu-settings/page.tsx 338c8ae4fcff6451465f303b389dd96387f662d0c26585435272ea29f1834ae6
// input: apps/web/app/(main)/admin/edu/answer/card/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/answer/online/page.tsx 917fe9aaace4ce5113871815a771f81dca3785210c1de0c59d4e96fe045443eb
// input: apps/web/app/(main)/admin/edu/answer/programming/page.tsx 3751243ead878cba24cfabc1faddbe4a4e1ad01d13cc91974289436d02140faa
// input: apps/web/app/(main)/admin/edu/certificate/issued/page.tsx a14920827deed2e3468fe962c7c876f6cd3ecea57642d22d5a4ce701af3ef438
// input: apps/web/app/(main)/admin/edu/certificate/page.tsx de675485b78e50cc91820dfa22898d01ebcbbb7eaae9035e5b862879e94cbcdc
// input: apps/web/app/(main)/admin/edu/certificate/templates/page.tsx 21193aa56479f90edfaff77596b526ce64f4e848a6f5acf805879ebaa6090d4b
// input: apps/web/app/(main)/admin/edu/class/members/page.tsx 34793afb8e4b7ff9168ecd217e05086328ac793f5a7ef8e2f3804c4ba5a83f0d
// input: apps/web/app/(main)/admin/edu/class/page.tsx b47cef201cf6260293752e0e60f07a4d553e14e1ec0006e97aa32d9e49323a82
// input: apps/web/app/(main)/admin/edu/class/schedule/page.tsx ece9e8e1bdcda42ed481e23d079ebe4833cad58e827ecfee4fe71ade78c03a2f
// input: apps/web/app/(main)/admin/edu/course/categories/page.tsx 09919fd63467ff3b383c9ebffc28e5fbffe09def7dccc78f9d7bf5a9c7f79c00
// input: apps/web/app/(main)/admin/edu/course/chapters/page.tsx 18d994989b136cb9b561d6f16bc7b2901f7334e970eacfa5181b14f0bf0f4503
// input: apps/web/app/(main)/admin/edu/course/page.tsx ed9e4568f2844043834f56386823ec6a6213f94d94f5cd5b0b28faff3c28c17f
// input: apps/web/app/(main)/admin/edu/course/pay/page.tsx 8c56a12b5ec2ba3ae48049d89c7c2173f2752179a9e7111dd91bef00a7d440c7
// input: apps/web/app/(main)/admin/edu/course/trash/page.tsx d0b73c64db8e4b4a8bf476340d8a6a46e40d61d84c22169f9a19bedbd1c69af8
// input: apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx 0eb239e8e2c16376b6ded7008319303cd9ac3110ac9aed747e815d6b9fb57157
// input: apps/web/app/(main)/admin/edu/exam/categories/page.tsx ea79f2da61021574ab4cf1840705249ac16b2fe4c3fca9b8ae6a80921e277500
// input: apps/web/app/(main)/admin/edu/exam/grades/page.tsx da8111a01c8efd58b5b1281fcb31fd981c50168f279d6b60f32046e5d2fc6a05
// input: apps/web/app/(main)/admin/edu/exam/page.tsx 2c2208a6f1b098f56eca0246d1d786cbf4aadbc3955a0417324786021b63c2ff
// input: apps/web/app/(main)/admin/edu/exam/questions/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/exam/ranking/page.tsx daf31578e68c38d92d0113d6bf1fd81a760eb5a7c0845ae24f825f20defb8df4
// input: apps/web/app/(main)/admin/edu/exam/records/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/finance/invoices/page.tsx 3ab186f1db590771305180fa4c664e732ef7d0e469c4439c8f99f8a5a042a8d3
// input: apps/web/app/(main)/admin/edu/finance/page.tsx e6bb53718fdbb70a6407656e444fa943d1b6ce74abfa180d69809f1a194dec3b
// input: apps/web/app/(main)/admin/edu/finance/statistics/page.tsx f2ed741cad7e27ee1769a07b4509765c972931619e5cf1f1f6e6c50ec3a67da4
// input: apps/web/app/(main)/admin/edu/learn/community/page.tsx 3dab61e5939a466d877a752bc90d01d51bb9bd50d8388cd8b8f1dee92045b2cb
// input: apps/web/app/(main)/admin/edu/learn/homework/page.tsx 4faba8a968aeae18f5bdf59849f58481c792c6c00a38938e0273df692b1edc03
// input: apps/web/app/(main)/admin/edu/learn/maps/page.tsx 73d60b7efdee723c6e48590524bc64984d70b1ce60844fc1f484583a645e5c86
// input: apps/web/app/(main)/admin/edu/learn/materials/page.tsx 9dab05072acf0caa59683ab70934801934d38ca7debd949ef317a2d0f43445d0
// input: apps/web/app/(main)/admin/edu/learn/page.tsx 1aa71711dda3feb92cd5e6d4b11b0ff4cd5152aa41bad5b275467d773973e9cf
// input: apps/web/app/(main)/admin/edu/learn/plan/page.tsx b23bb8d10646465edc3df2b3c07ff16e5162cf2eaa9c0c79cf4d9c51ece16678
// input: apps/web/app/(main)/admin/edu/learn/recorded/page.tsx 1ffc00eb360efa69bd7d4f0b83a9179fe4b644b7a646828cd379f08cac447eb3
// input: apps/web/app/(main)/admin/edu/learn/records/page.tsx cacaa9acc985f9af23be1d0392c22319c61d07cd1fa0437550ae0ff2ab78a011
// input: apps/web/app/(main)/admin/edu/learn/remind/page.tsx 7da658d90b72e921b2df980cbcfebf81652677a5fa241d1d397b01e5a549bdb8
// input: apps/web/app/(main)/admin/edu/learn/signup-batch/page.tsx 9d498e367317b835d574fdfb0bfe55396e2f156c977010bec7e531eb0e1f0a28
// input: apps/web/app/(main)/admin/edu/learn/signup-batchlesson/page.tsx 0bddac00feaa297231f0f39bea969967243aa9d411694c818f4235a5bd267886
// input: apps/web/app/(main)/admin/edu/learn/topics/page.tsx 20960523aedcfeeb2f33bb253ea885d96b528b32d678cc892cdebd12b11a3b99
// input: apps/web/app/(main)/admin/edu/page.tsx e07b593c569c009d1d4d6cbc72906b967568e3f6b756878821d2b603b29efd4f
// input: apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx d0eb5865a6ca839b86550754a1f84f9334bcda19a361f505411a6725be9902c4
// input: apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx b92f77a85fb30b76b31c77ea399405f87c923927586c9e72a69bf6f43462d44d
// input: apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx 395cffc1ae92371e7ba4049ba86c9a51cf4a8d094033b4fa4324297058dddca6
// input: apps/web/app/(main)/admin/edu/reports/signup/page.tsx d9290c579b82203bf305ba7be8cca8540421cd85b229fbdb7e93418c453fbc06
// input: apps/web/app/(main)/admin/edu/student/detail/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/student/levels/page.tsx e50db237da95ce926297fa6f7d94f0b2e0e5c9317e309bd236b163796e2731c8
// input: apps/web/app/(main)/admin/edu/student/page.tsx 3669447a2730cbcd37292ca9d88292362dc5d4cec1835077d555f7dc69296b84
// input: apps/web/app/(main)/admin/edu/teacher/detail/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/teacher/page.tsx e8a71a32891b909ad8ef862b92b6a48bcec280710e753b584e20eb4afd364661
// input: apps/web/app/(main)/admin/edu/teacher/review/page.tsx 64bf7cabb1d30c6d681589e5a1528e49703cd772a2a626d0d65b640e8f27a076
// input: apps/web/app/(main)/admin/exchange-rates/page.tsx 967133baa041a63f7303d2156e2afca89f177572005931b657d30f17200624bd
// input: apps/web/app/(main)/admin/feedbacks/page.tsx acc4c7807ba62314fcbf365adaa337626e845d2c42ef43469d43e234310ca065
// input: apps/web/app/(main)/admin/fiat-account/page.tsx 0e080278a5ed4e247b7feedd80bcaca132d4b2f508efae57a96787aedb5b7b21
// input: apps/web/app/(main)/admin/gen-apps/reports/page.tsx d157f49cbb495337b212ff20577aada832924b96fa1e99af5ed27e68a315d1bc
// input: apps/web/app/(main)/admin/gen-ui/ai/page.tsx cf11be96227f7718b00df298148b29fea8c12aeeebaa7a2059d12a80228510e3
// input: apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx 129930218269975025a4eb4db21668053ae137b7b163938e531ee15cf79aabba
// input: apps/web/app/(main)/admin/gen-ui/drift/page.tsx a5dfd5ec680ef82cff5783579a1cd3ae555c4524505346b6fe3f64d13d3924d1
// input: apps/web/app/(main)/admin/gen-ui/page.tsx 4d1d2f5e9189302174d5d3f815571da835a5bd9d5fae4daf587e6f44fb926b06
// input: apps/web/app/(main)/admin/gen-ui/preview/page.tsx 78566ff893d1c74afc1242e195ccd00d72d5a5bebd28ffc41607c15bb2c3416d
// input: apps/web/app/(main)/admin/gen/[specId]/page.tsx fcfeae39099709ac0c473dd4fac693cabfc2be9c7db1824a1a0453d8340c674f
// input: apps/web/app/(main)/admin/hr-approval/page.tsx 766ffdb4dc1e8a05d427cb5d2bf5ef556d02dc3e6dcb73a01ec42b43107e85e8
// input: apps/web/app/(main)/admin/hr-attendance/page.tsx b242f6e7bc3f6e8804fe4a0a1e16be03cf9ad6c260aa254ae40476b535f1012a
// input: apps/web/app/(main)/admin/hr-data/page.tsx 9689f21ad9dc4e7f39bdeaf38efc0ddbe35519ab30ee3d0b7984241f1376dc33
// input: apps/web/app/(main)/admin/hr-lifecycle/page.tsx c54f8b4a014a688eaf4e85a0bd9633ff76b66dd5b069a129db40834692777b75
// input: apps/web/app/(main)/admin/i18n-dashboard/compare/page.tsx 106b1680bdda28d01fa76e67e936fdd20211a5de381d98bdf7876279234383d4
// input: apps/web/app/(main)/admin/i18n-dashboard/missing/page.tsx 7e91db0c902c1d02b7e0b04cbbb56cf8bd0f4fb94c435c29028f1d5e8c48e6d1
// input: apps/web/app/(main)/admin/i18n-dashboard/page.tsx f24be6ee6b1075327d755aa6d1623eab2e6bdf6dcf9721df7032a61ef42d706a
// input: apps/web/app/(main)/admin/im-channels/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/admin/invoices/applications/page.tsx c1b0efb0b1cc1b720e9d5a0fbe956ef0e1ad49f5e008444a7d3da8ba6c5456b3
// input: apps/web/app/(main)/admin/invoices/titles/page.tsx 9d04b13dc92c4096f3e2b2d6784e78010596cd0efd1f307a9fa5188b02a6b984
// input: apps/web/app/(main)/admin/live/categories/page.tsx 79a1cc0d600581d79efe1e5eae26dda54b56022bb74b0c14a35dc2d30e72a892
// input: apps/web/app/(main)/admin/live/lecturers/page.tsx de44e676bb6daa97c08d914695312a52b7466680117f52f79d9729969725fef2
// input: apps/web/app/(main)/admin/live/page.tsx d9c214fb45651341663035d9a27cdbc8432f7430da67aa73479adaf94cfc436c
// input: apps/web/app/(main)/admin/logs/page.tsx 05489b5a0ef0b1e516f8a63c2ead09af45057739a351c2938d9f149639bcd6b0
// input: apps/web/app/(main)/admin/lottery/page.tsx a96b979df64195e8ea0361d26947118ed67bd6c84c439d59e11d102b8ff93630
// input: apps/web/app/(main)/admin/member-groups/page.tsx 4ef523e499fc474cc88f8f064c999a0aed838f06be16d4c694a8a7753e83a946
// input: apps/web/app/(main)/admin/member/blacklist/page.tsx 5984b83898deadeff73d18ed1bef06c99c3c2762e214742feeb948133a8e0ae5
// input: apps/web/app/(main)/admin/member/companies/page.tsx 67091ee6e33d6dea0cfd628fc0d5fd068366bc44bbd01a9bf48c204e80a0c7b3
// input: apps/web/app/(main)/admin/member/company-types/page.tsx d3dcd0575d8c713b0cece5937ac6e5415f3ad45c6e50090f5d28d550c7dd807b
// input: apps/web/app/(main)/admin/member/departments/page.tsx df123fb72553a1861f603c69b7a257c710da37e357c20028adbaa476186cc03d
// input: apps/web/app/(main)/admin/member/logs/page.tsx 6bb8f9aa7dfc67d2bcc4bfab5de5a936e82371308f8cc6de317e93d76b4fbaf3
// input: apps/web/app/(main)/admin/member/unaudited/page.tsx bda26d221b5a5e69f223b212193a08c5fcb9704007e3460ca25c2e8cacef3aba
// input: apps/web/app/(main)/admin/members/levels/page.tsx e71828111f436c1880eec0464ad3c6b940017fcad1c0cd0aa2520b255f474cff
// input: apps/web/app/(main)/admin/members/page.tsx 3e2b535f03d4a692eb34f7bb40d5b8e6fa9c9ba4d3c86a65e91817ff24761dc1
// input: apps/web/app/(main)/admin/menu-permission/page.tsx 32649f0bfc66bf902830937f973fb46562464f08ea265f7a6b925b2b57736e59
// input: apps/web/app/(main)/admin/menu/page.tsx 3348397b52000cc5857493385e0f8dc722dbd15c2671abf73be627f32f1dd5d8
// input: apps/web/app/(main)/admin/meta-learner/page.tsx 1c553e7dee3202cc738848e733e155f858f419c0d0818631daff9236be6aea0a
// input: apps/web/app/(main)/admin/model-pricing/page.tsx 653a8b2ec7f794e87ba2bef28ae91f4e6081f77519b713c9b1166e00d5f822a9
// input: apps/web/app/(main)/admin/monetization/page.tsx d935aee81973a8e8e8dab47faf45aa2b668692ece5491172e1e41dbcb969061c
// input: apps/web/app/(main)/admin/monitor/alerts/page.tsx 1b1448e1f9138fa4fd763be8fb6c74d7e490010bd5ad07b4f98705678c76e6fc
// input: apps/web/app/(main)/admin/monitor/funnel/page.tsx 286b8aa17d5540281779957f27ae6e6232487c6ba1065350d1b4e91d78eeebb9
// input: apps/web/app/(main)/admin/monitor/panels/page.tsx 9c62d34d6ccac0df824dcc389ffc5e692464ab60f084634d603fc532c60c26d2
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
// input: apps/web/app/(main)/admin/point/records/page.tsx f0ea13b6d671b00fe39d2886557affa4e0869484f25f33133183305ef8994cf9
// input: apps/web/app/(main)/admin/point/rules/page.tsx 37a63b6ff119e59b18dae45d4d1bccbaa51d78ea921de235240a0821fbe391c6
// input: apps/web/app/(main)/admin/points-mall/page.tsx 7dffc99d4b703e1e797f5f2a03090efffe40083673ff5aaf277e1cc9bb931514
// input: apps/web/app/(main)/admin/post/page.tsx 7e31bdf99698617e3a7147d7acf42ab9a11074f4a94ab520cdd9df7d35ba2a33
// input: apps/web/app/(main)/admin/private-letters/page.tsx 3aea597b073e139b768a9f3bf61350475344559b27470f4689f48649cca44d07
// input: apps/web/app/(main)/admin/promotion-rule/page.tsx a49d4f3aa0e7a9ddf1265f68e47582b364273d015886221ec7a17ddb9267160a
// input: apps/web/app/(main)/admin/providers-health/page.tsx d04f85ca59dc403ea5c10e151aa05a3b8ea5fb0d7ac7225428fd5bedab743034
// input: apps/web/app/(main)/admin/refund/[id]/page.tsx 0cb265cf2917bdf5ffcf0ef2ce1a49b6bef705a49958a57159cb48356ded129d
// input: apps/web/app/(main)/admin/refund/page.tsx caefa9d40fef345e1599d7c40f272b91faea2abca132ee91030548ed985e2a00
// input: apps/web/app/(main)/admin/relay-param-ops/page.tsx 1dcc6afb7063f1f3a525981a082003a3a2d3659cead216d19d6f3ed6cb0fcfab
// input: apps/web/app/(main)/admin/relay/account-pool/page.tsx dfa0e49d0b12585fee4bb13a5f4fde3e9b53008bfc01acec2f050962dbb226d9
// input: apps/web/app/(main)/admin/relay/alert-rules/page.tsx fe67d9bf6dc24f47e4fbf97d5fbd4bfcf3857990046824527c5f7b256b9fadc8
// input: apps/web/app/(main)/admin/relay/auth-sessions/page.tsx 830ab6c9edfd7f20ef21a64030f1cedddec2e0fe35d1aa10c90634a972c448ab
// input: apps/web/app/(main)/admin/relay/capacity/page.tsx a7eb799dba8b5a58e455d5596c55e7020950a05764cc28abe8446d5fdc862074
// input: apps/web/app/(main)/admin/relay/channels/page.tsx 697ee5e50a5a7820f2e6a36088fd8b3d399dacfad40a2809da3f08d6e140bf26
// input: apps/web/app/(main)/admin/relay/data-management/page.tsx 0ca6482ee2a4d9eb5ddbdb256d71f2749684f0db2ec54b7e97b23829fe3c8285
// input: apps/web/app/(main)/admin/relay/discovery/page.tsx 745abed105e3bdd5badb4704a9bf100827e54f84e71d1baa9ee1be4871d4202d
// input: apps/web/app/(main)/admin/relay/enterprise/page.tsx 7b671715659bad960b06cf29a5ce3436c1c94bcc02e803979a7e6afa0848808d
// input: apps/web/app/(main)/admin/relay/error-rules/page.tsx 6f61d7b4c4cdb98d68d01cd83d637f459617436692a8b7216f84368f85e5033e
// input: apps/web/app/(main)/admin/relay/insights/page.tsx faa3f35f6fb150dd727c6b703ca6631a88e5c5874841c58d572e61e3334214cf
// input: apps/web/app/(main)/admin/relay/key-pool/page.tsx aab6c4c60c07d3ab9c23ee4b418bded870bca889c95e61fe0cd877c1119aba87
// input: apps/web/app/(main)/admin/relay/key-scheduling/page.tsx 6aa9a8a8b0a65a61d0d004a3fded6e662c972b48ffd00c1e420a15e8d7edd6b9
// input: apps/web/app/(main)/admin/relay/logs/page.tsx 471844159e5bd50296b714f7be66c79ed4f6a9c17c56b056b043b138fff1543c
// input: apps/web/app/(main)/admin/relay/models/page.tsx 1b401f7f2abe46f7f10c25a7fbdb7eef55968655827adc74bc869b5bf997af4c
// input: apps/web/app/(main)/admin/relay/overview/page.tsx 82c5a90cf658e3933df16764d8a5b1434bec141da15a9c41645f9218189dc839
// input: apps/web/app/(main)/admin/relay/page.tsx 63361c68bfb478c05e53a4745c7998e7eac688ee3be6850551d323dc4e63b97c
// input: apps/web/app/(main)/admin/relay/peak-pricing/page.tsx 70678ec6df0c7d4ef064b2ba69f6255933d65abc8d56cc1b817a0b1e3f60c962
// input: apps/web/app/(main)/admin/relay/plugins/page.tsx f04d65652c9345019184181ec779da907c95a3dc70352fdc262fde4c38d52480
// input: apps/web/app/(main)/admin/relay/prompt-audit/page.tsx dc42086dad9ad1d31186b9dc648563ccd17fff26212d7232436d4aca50803b93
// input: apps/web/app/(main)/admin/relay/tasks/page.tsx 498c66d638b09cdf0ceb5b62ccefa2bdcfb32319ec557a0b3bbde6f97d619433
// input: apps/web/app/(main)/admin/relay/user-attributes/page.tsx 54c2d04990dea0c274caf00a428b0c939b1043dd496c41137fa3952a00868f47
// input: apps/web/app/(main)/admin/resources/categories/page.tsx 5af796cf40f01c11940a753a905928e27857f80e742a562ebeba8bea6a6c9f79
// input: apps/web/app/(main)/admin/resources/page.tsx 99fb85475cdaab69ea54091839e80643d4e288142f1c55e41da3646f0511f852
// input: apps/web/app/(main)/admin/resources/product-categories/page.tsx e0656238abbf81f4b817069b4e3719ce6348f6339de3997f4f480fc209dd8df0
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
// input: apps/web/app/(main)/admin/security/ip-reputation/page.tsx 3996cfd1802029f377e08e7992747805e48dfafb8b21cb0e023367c662a591f0
// input: apps/web/app/(main)/admin/security/threat-dashboard/page.tsx 1afa0c4d8c10a38c8363d91ada4b5ce1c3ffe4b6f8909ac962a1306124e41007
// input: apps/web/app/(main)/admin/sensitive-word/page.tsx 7d28ab2d270b6587850b7e6121e880472e911c1ce1df4bb63809d8340e05dbcd
// input: apps/web/app/(main)/admin/shop/withdrawals/page.tsx d6408d6e4ad1970992a07e4d6cce521472ef774fd68ffc991b94de55c811189a
// input: apps/web/app/(main)/admin/signin-rule/page.tsx 39216799e8dfc678a007d06f58cede2ecb321a76526c46c07aa710f0da26cc75
// input: apps/web/app/(main)/admin/site-map/page.tsx 9b45c530f11a918ebdfa2c10c29467eaac495821db2afb82c5f178fdf6c4fc62
// input: apps/web/app/(main)/admin/sms-receive/page.tsx 629e870110fb434615797da94bc737fcc087dc7834edf0476caa62d016d760fc
// input: apps/web/app/(main)/admin/sms/operations/page.tsx 203c9e54426c5fcaf1f6aa3eb3a7c291220f3b54c9da5b4194facaf6f51511c1
// input: apps/web/app/(main)/admin/sms/page.tsx bca0d3cd077cbf3294b37d72996a51377afe57fcc6f537bd94cfa7cefe01432e
// input: apps/web/app/(main)/admin/social-insurance/page.tsx 1f43902619c36295ce26f8029d40ab55c5bfa417c0cd54b9f6e893b5fa2e9dd4
// input: apps/web/app/(main)/admin/statistics/page.tsx 023b431421f5d6eb88b349f7d31488a3a0c9da70ef7413deb670998bd9b31a07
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
// input: apps/web/app/(main)/admin/topup-config/page.tsx ce718497f3dec53773249c7d561bd1c7d33e9faacd4b607e9a722fc8cbdd6228
// input: apps/web/app/(main)/admin/unauthorized/page.tsx 17e60967c96e752ff19c0ed8f31cdd436f33cedb2c358fe0658caf255077baed
// input: apps/web/app/(main)/admin/user-margin/page.tsx c0a92a73ccb68ae29cfa894b189d0eeddb660f390a0f9479bc24b3a1ec0f17f8
// input: apps/web/app/(main)/admin/user-stat/page.tsx 4807b7ea44569069bc8c09c0c140e4e09bdabba6bef9ba274ff8541c802126f8
// input: apps/web/app/(main)/admin/users/page.tsx 1be80735a4122f0e641a42ba86cb715dc80e9cc49ece26693e5a4c614d77f639
// input: apps/web/app/(main)/admin/video-logs/page.tsx c781a92c14fb42afec1780637982b769814decb876a7807ac0c442e656cd43a6
// input: apps/web/app/(main)/admin/vip-enterprise-leads/page.tsx b5b1c11b296fed875b677416d122c9e04e55dcfedc30590285caba8bdc2354be
// input: apps/web/app/(main)/admin/vip-funnel/page.tsx 913c44d467e9973d99264623a5740961b403757c9efdb7c125b4989cf5c9300a
// input: apps/web/app/(main)/admin/visit-tracking/page.tsx 05c43bfc56c0cb7cccc4f47beafe19925db118e68c31ddbf3e2e26446f6c0a28
// input: apps/web/app/(main)/admin/visit-trend/page.tsx f2a4038d7ccfff6d2f492588ccb2e22f38f91a855e4832d85265248ae3596eb0
// input: apps/web/app/(main)/admin/wechat-hub/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/admin/workflows/page.tsx 08fc72f0ccf6c2ec6c1b85e1f0b0906156bbbe6b37624a8acf130a6f45c6d898
// input: apps/web/app/(main)/agent-canvas/page.tsx fa0fee8333bbd6d650a1a7f297700993d52a00930f509f5f40dc00c7b8579889
// input: apps/web/app/(main)/agent-kanban/page.tsx 407708aa64c2e3312a29b075597f5186a32517d3c250659b2a5c20e08839af12
// input: apps/web/app/(main)/agent-plan/page.tsx b9bfb43736fa7955ec0aef8ff68c5bf1122fd3eedbe520f3e5adac1361974473
// input: apps/web/app/(main)/agent-plan/progress/page.tsx 7f2c4c604271eceac13b554edd07830aaa317d884a671a2afb5ae4e5b67e19b1
// input: apps/web/app/(main)/agent-runtime/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/agent-timeline/page.tsx 78671fd44375cbe11c6384c2a0b5ac4aedd019d684bab3284ab64ecfc00de263
// input: apps/web/app/(main)/agent-workbench/page.tsx a4119e2d91aaf8d8958b7f43d51070b074715d302ce7c6df7332fc66b1da6551
// input: apps/web/app/(main)/agents/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/agents/categories/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/agents/categories/page.tsx 294076abfabee3b82d4326bae0760905fef1639c4ca871c830553338016801bb
// input: apps/web/app/(main)/agents/create/page.tsx 1f0b7d0493d3678ddafa1e1accb28f986fea5a2d1a366c15deedcdcad80ef4fb
// input: apps/web/app/(main)/agents/edit/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/agents/featured/page.tsx b77ae3dc378dfea9a8112e939a456574d3ba024a23142a73b65cd4d2ee396323
// input: apps/web/app/(main)/agents/my/page.tsx 123357fdef1b778a64c81c2766eaf3b592a6674d5c3e46a1c61de2cc94792268
// input: apps/web/app/(main)/agents/page.tsx cd9616ac434dc313a8884542ac52663afa5bb2ec6a6e5968ec5caa9f7527f668
// input: apps/web/app/(main)/agents/stats/page.tsx 2d68334f27be43edd9695a80e95095afe5ba77dd5d1058383c505ec471f02470
// input: apps/web/app/(main)/agreement/[type]/page.tsx b167330246e0fd2998b8edcb706edce7a077fe2ad3c3f343554bc7921ddc8472
// input: apps/web/app/(main)/ai-career/page.tsx 77967374826f7d29a11dfa5c59441209b5d337ef79bcad3312e3c0773b66ab44
// input: apps/web/app/(main)/ai-generation/page.tsx df2762339285f36369239c3830e3325890ed53a1089c47bbd65aaac11ad27002
// input: apps/web/app/(main)/ai-generation/video-tasks/page.tsx 1d34481a20d2f206a9ea6057d73c8c41122e143ab75d014365d39bcea0235ac0
// input: apps/web/app/(main)/ai-skills/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/ai-skills/page.tsx e555e67eebda0e8e015989867df1e4da462aedcbec47e9798b165c5a5a9ba1bd
// input: apps/web/app/(main)/all/page.tsx 87aab72500d3c331fe9db030f1144bdf1792caf28783646b2fc30fba50f3873a
// input: apps/web/app/(main)/app-permissions/page.tsx 2c545a93b76c0a231440ba9d43ac6df057141d2d5a65d84d24fda2960df77915
// input: apps/web/app/(main)/app-square/authors/[userId]/page.tsx 72b0194f337be5c3c41fa5b40737bcb37273ab190a1deaec154bda3cd81d52e0
// input: apps/web/app/(main)/app-square/page.tsx 852418ed684bacc8fe21590f874460b883e19ce72261f91c17c622a158c63e2c
// input: apps/web/app/(main)/apps/[appId]/[[...pagePath]]/page.tsx 51e6441077a94791443a15ce0ee99a55d93473eb09ba98b3863723e63709cc68
// input: apps/web/app/(main)/apps/[appId]/data/[collectionKey]/page.tsx 8da8c36e7c203f3f26b22c62ebaa55a0655cc13a84171a63400ded466c3ffc08
// input: apps/web/app/(main)/apps/[appId]/settings/page.tsx 2ea874370d8dfd3dd39488b7c12498176184a924d660e39ff6c2fa8aeb3a18d8
// input: apps/web/app/(main)/apps/page.tsx c0d87df9773b722e6bc6616cd418f79d79b28f50dd66d59d9caad0d67de6f8e7
// input: apps/web/app/(main)/artifacts/page.tsx aea2d26992af171a019ca26e312a558e8640c3977f273b25d091b90f345961ed
// input: apps/web/app/(main)/assets/bank-cards/page.tsx 23e6faaf9a91cf5f18cf76151838620008725027d1a3cad80025a174df76eab9
// input: apps/web/app/(main)/assets/page.tsx 9439aed03689e18267921f0e4c11134a6d74db4018b1808ef95b6c47b022f9e9
// input: apps/web/app/(main)/assets/recharge/fail/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/assets/recharge/success/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/automations/page.tsx ae8fe9664e7e081d8360809b8e28298bbb9785a6776aa105cfdc94bfe575d1d4
// input: apps/web/app/(main)/available-channels/page.tsx d0f2f3006c18ddbf8bf97b97786b224e4c3135e7f33d9642a33df88d92c92eae
// input: apps/web/app/(main)/business-card/edit/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/business-card/favorites/page.tsx 0ee0d680df73c304de875f2eadff72699315a718a93cd705d79b965eaf9df3ea
// input: apps/web/app/(main)/business-card/page.tsx a1ff0eef550cf4bdd28249a50215e90a80e7dd6f01ce8b8fbbd4e69f501abc92
// input: apps/web/app/(main)/business-card/share/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/business-license/page.tsx 07762a31c5107aee9e1c2719431f4c1891fa97fdaca9c1bf09d83e9bc485cae4
// input: apps/web/app/(main)/capability-apps/[id]/page.tsx a9b16b439a0d9227f3391b8c7929f6be4118d06f25a8930be5afaf8b58e5d841
// input: apps/web/app/(main)/capability-market/page.tsx 9e72a46e17130d69a5d772c8a7b7d4f3e38888208ab2c0b0ece1fcbec1f5928c
// input: apps/web/app/(main)/carte/page.tsx 7294e8e110049417bfe632aa4614b0739dec5679a0a12213771e238015175d0e
// input: apps/web/app/(main)/certificate/[id]/page.tsx 9c30117531e359a5276310ecaf444f92e020a9a262a1c6998eb50dc4e59b565a
// input: apps/web/app/(main)/certificate/download/page.tsx a4d5989bbac349a728df7fc9e41347b748dd5998921c35419b1be8ca49ed2d7b
// input: apps/web/app/(main)/certificate/verify/page.tsx 3a76a90b9ea291c222719062f2de98362560918faa89652307bdfd6c153a67be
// input: apps/web/app/(main)/channel-status/page.tsx cd96a600eeba925827c9f73793fb4458e3585216ee01365efaf23e47378b5319
// input: apps/web/app/(main)/chat/favorites/page.tsx 08038f9e430c839f3604801ec1faa1c91fe44c0732dcd01d1c47bef570e24135
// input: apps/web/app/(main)/chat/history/page.tsx 78821e17148cea1e900674124a1314b95a5bfaf7e67eb05cff7510739b4981c2
// input: apps/web/app/(main)/chat/page.tsx 63e83be49a67272836b1e3bfd75b81405366b79b837eef7e60cd5ca2c7fcd87a
// input: apps/web/app/(main)/chat/settings/page.tsx 9274c27fa9373df9514461508baaffa6bf4145e27fcbc3aa010ee4fdf6f8508f
// input: apps/web/app/(main)/chat/share/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/chat/templates/page.tsx 6e4060f13bae5489134611017f4d544cc56db8c896981b692570af081475c645
// input: apps/web/app/(main)/chat/workbench/page.tsx 9b48b2e08f11da8c24b76650cd9c26cf77eeeb2f73edaef46416571b950019b1
// input: apps/web/app/(main)/checkin/page.tsx b414f0f6daf82b2436ae63a0ffe5f0eaf134ec467c643fd8c769fc36ac90a9b6
// input: apps/web/app/(main)/cloud-run/page.tsx e6f22a953aae6ac6ad39b9df8b7d24e1d631936757e87e9e2c63808212c108cd
// input: apps/web/app/(main)/comments/page.tsx 3ebada7ccbea36c77b9acbfe8b7e9cf562833be35ae2dad05c8499b5b590f21e
// input: apps/web/app/(main)/commission/plan/page.tsx 2789cd3909c36bd29e685a68e044ff5ca05d558aaf11c8d7dcb4fa71973aa742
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
// input: apps/web/app/(main)/community/plaza/new/page.tsx e63145356e63b7e4df90f13b173bf7e90d6f95e54cfa3e7df8f5305f42b3a1cb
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
// input: apps/web/app/(main)/computer-use/page.tsx 4378157c26afe363c459394953260dd937c9b511c7c8d644f4949431f29b1791
// input: apps/web/app/(main)/connectors/page.tsx 7a00225dcc3816d56a5ccaefbcae787ddf9463bf52f7940add39f0f7b8da6cc5
// input: apps/web/app/(main)/contact/page.tsx a1244ad845dc6efc120ddf139abe78f25c3a8609f44c1f46852c9b4e773200ad
// input: apps/web/app/(main)/context/compression/page.tsx d86cfb865da05ba1644b7731b0f3161dead8e4de30dbbb4c5fa28703cc08c9f8
// input: apps/web/app/(main)/context/mentions/page.tsx 8a7484a69a100ef6181e7f11659210607355f7105c27a01f0ecbaa68a091bf41
// input: apps/web/app/(main)/context/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/context/visualization/page.tsx fa3eab5264ea3ce5c6aa717ff0088e41761f5a5551f7f6383466fca71a6abd77
// input: apps/web/app/(main)/dashboard/page.tsx 3058be4970cb296590e7810004be78f97618feb59d83fc268fe21d134c956b59
// input: apps/web/app/(main)/deep-research/page.tsx 3ef56112473f8bffeb9049d90ab0ba80bee0faa5ecab3357db89910b07dae8cd
// input: apps/web/app/(main)/design/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/developer/api-docs/page.tsx 806898335b016606efeb9eb3781b2e68b0bab724eb92988c0ff07a29e957489d
// input: apps/web/app/(main)/developer/billing/page.tsx 642a423dd02cd3376df941519e0508e97e6e93a7fecacd4b0ed9a96923159d64
// input: apps/web/app/(main)/developer/capabilities/page.tsx 8f2d5bdc44630d9aa212c59f9674d090243e062dfd77144693c591fd73190221
// input: apps/web/app/(main)/developer/conversations/page.tsx fca73a56359261c0f8e4f5745018020694221a963f82b0166991fab642b09b28
// input: apps/web/app/(main)/developer/enterprise/page.tsx 6e72a0c00997523a46eb8a28f49ee023fb6eabf22e7428ceb1633eb9634e34bb
// input: apps/web/app/(main)/developer/error-codes/page.tsx 7d4de61f2581cc4a0cb98c313a78a13b96cfdc405dfbb6e05f9ac7c08f2e372a
// input: apps/web/app/(main)/developer/ide/page.tsx 42c29f8d9fd8d46fec00270e1d6fbc4a7b7d6343c38b32df070b640bcb9fbe1a
// input: apps/web/app/(main)/developer/limits/page.tsx 2f8ea5555948292a8e4cb508c290747e14212e74ec881272cbe62ea7a691aa83
// input: apps/web/app/(main)/developer/logs/page.tsx 0b37f197d01fff2d81218bdf28210e5a6cd62d418af0ca32312b0cb2cffc27f1
// input: apps/web/app/(main)/developer/notifications/page.tsx 3e05d0da7718a5fb18537caf2ca674bd756d75fef7076778371a785efd6713b9
// input: apps/web/app/(main)/developer/page.tsx 19c88e0ce3309058515b1e7efd32fe115826f2ad4b3c4824f5203a5494bf7df9
// input: apps/web/app/(main)/developer/relay/benefits/page.tsx a3b7c42968f2ebe785889fa88c4f1e28a03b2dfcfee41315739870a95ae47222
// input: apps/web/app/(main)/developer/relay/keys/page.tsx d306ff1d7d7d68679e43e843fddfe0273b15af7ca333a35267a9da52037be256
// input: apps/web/app/(main)/developer/relay/page.tsx 52bc59bd0122addea29b07e1e544c31a4355571ddd91dc357f273ec3efbdedd0
// input: apps/web/app/(main)/developer/relay/usage/page.tsx a3feba28b60c1e5f80ea4b6e58d752bb74a47eb06046967e10caee50d38b00dd
// input: apps/web/app/(main)/developer/sandbox/page.tsx 52adb6cd9befd9324a1855a473987c44b620113082fc82e7943bcbe5d9033030
// input: apps/web/app/(main)/developer/settings/page.tsx 30d02e6c23c8a20169e6154e85f7dfc9acf5f6fb11b029d68d33200d15de0fad
// input: apps/web/app/(main)/developer/team/page.tsx 3aa3f9dbd0df016bc484808779581a3597f2338220d5ed7723674072e4a8001e
// input: apps/web/app/(main)/developer/versions/page.tsx 0aac272a307e17965da1dd6e8b4d282f67076a94e827cf7b80dc8127d4d36c7a
// input: apps/web/app/(main)/developer/webhooks/page.tsx b888322f91d9375a7ce688ae9430d401c1196667530db51732a0ba31f528fa94
// input: apps/web/app/(main)/developers/page.tsx 910d713d01c9003a601923727cbb3524fe7f344276d7b4f61615d4f921873cca
// input: apps/web/app/(main)/distribution/commission/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/distribution/company/page.tsx d59c4ae14dc15d6328d5be40fbd4e5bb94950aa066f78f7ab162bb35eb7ca3f4
// input: apps/web/app/(main)/distribution/orders/page.tsx 1a3bf5d43e6984c97d5d8fbe2275b774bbc3432990a308e020b63820a5b151fa
// input: apps/web/app/(main)/distribution/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/distribution/referrer/page.tsx 86736fe957b22fb93cbe7f483f2504df5a5486e2f4a82f81acf014d89484adcf
// input: apps/web/app/(main)/distribution/team/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/distribution/team/page.tsx 902ce1f389aa4b0bec01bec0f5e7ff647ffb692883b5067ed166111c29e624fc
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
// input: apps/web/app/(main)/drama/page.tsx 0e05f71d09c0017e809bca8549bad19586703ef65a81311d41f86553dc34fd30
// input: apps/web/app/(main)/earnings/page.tsx 30833050c59551db4937e04576b3ee866cd2905659cc052501ee45a96a8ddf25
// input: apps/web/app/(main)/edu-ai/aigc-tools/page.tsx adc15a713778f41bedb3625234871eea03e09bd09e9d3b9e1e0f3d785600a578
// input: apps/web/app/(main)/edu-ai/certification/page.tsx ce97035c1f58f236d59163d5209166eaea6c7576695e4a5f16b7bc1c9b33a4ea
// input: apps/web/app/(main)/edu-ai/courses/page.tsx da28b690f69f8a7c9c67e3bfb3809a9bdcd87154edc427c045bb5632a130a108
// input: apps/web/app/(main)/edu-ai/map/page.tsx 0cfcc790e0fd6e639a758d4a6bffe1c268f391defbedc5944df18b23df02e71c
// input: apps/web/app/(main)/edu-ai/marking/page.tsx 5a6b53511da201347fa37c58f0c028330d0c5d94375935e53d5edbd13c0f9c50
// input: apps/web/app/(main)/edu-ai/outbound/page.tsx 7051e268584b967a7898ec8b455fafa0c06f3e92e5121882273e4fcef69999d4
// input: apps/web/app/(main)/edu-ai/policy/page.tsx aae1e865e1a563f9afc4422c8aae1020df7512aae8b19fac2f61ba7de58b2635
// input: apps/web/app/(main)/edu-ai/tbox/page.tsx de47fccf28cbe316ee7cd095bab53e46f4a8a36c04249befd7fe50188f82cf85
// input: apps/web/app/(main)/edu-ai/video-compose/page.tsx 76aca5759c48abab736cb33b05556eafc421b0314d047ef6e9df2e68696326d9
// input: apps/web/app/(main)/edu-ai/voice/page.tsx 0fa8917a68b99dac59f5a0a990ad1b9d46301488160646972ddec6f3361019c0
// input: apps/web/app/(main)/edu/attendance/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/courses/[id]/learn/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/edu/edu-management/attendance/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/enrollment/page.tsx 8567c9ef210e6dd75c4c723ab571d57e136b91fc505c15045e2661ef3b0c69c3
// input: apps/web/app/(main)/edu/edu-management/finance/page.tsx 0079ff51eeb63b33c10bd2316cb9c18663e08db29fc4b1604f593248e7d41d43
// input: apps/web/app/(main)/edu/edu-management/grades/page.tsx 61105889a152f9face06910aeb61dbbf8c75273b805d0be0d8b2284860509d7b
// input: apps/web/app/(main)/edu/edu-management/grades/trend/[studentId]/page.tsx c3ee9b429ddb39705c8758d8fa9055f544d881ffb04ceb18cb7e6ccc6389f227
// input: apps/web/app/(main)/edu/edu-management/history/page.tsx 0615ad92f5fa626e7adc275e8cf18e2df4e17609f5158fd1967a3b91a656b29b
// input: apps/web/app/(main)/edu/edu-management/homework/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/meal/page.tsx 068f5efc3e3961023fc8cae9c32313d595013442c3e4cf028c38684c23ab7918
// input: apps/web/app/(main)/edu/edu-management/procurement/page.tsx 41e741db565702650780fbfbba34ee1b4e22e5fbe5cb12ad2971bb62137df4df
// input: apps/web/app/(main)/edu/edu-management/schedule/page.tsx c8490da1bfbb16c430a8d8d52106c2b57763f64aeb698d22ae934bcb6b406ecd
// input: apps/web/app/(main)/edu/edu-management/scheduling/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/study-plan/page.tsx a694a3bcf917afe21dab9bf015fcc45374464695a31d9812080d144a00503899
// input: apps/web/app/(main)/edu/parent/bind/page.tsx 2b3b9e0aece73e77d09a1cd9fb85bf54480887ddb84627efce8de7d6a273f303
// input: apps/web/app/(main)/edu/parent/page.tsx ec871cbfb564013ca6d9b2aa7620c06cda4a63ec38e816ab6b9605c4434609a9
// input: apps/web/app/(main)/edu/progress/page.tsx 314eff1c0de70a6fb2579db147793137d5e4f37e85c1fed88e62f4ea69fae44e
// input: apps/web/app/(main)/edu/qa/page.tsx 7b884ee1090ca9b1beae6d177d5c7d981c9030cd2f0110fa6bdb0650e240425f
// input: apps/web/app/(main)/edu/schedule/page.tsx 5e57a19c24ec8ce852e0322f8569df5408ac85c9e07c56c0a09b969400d09bca
// input: apps/web/app/(main)/edu/shop/page.tsx c94bfd60880d3c80f21c55071f7468aba8720c52ccf72ded8bff0cba990c985f
// input: apps/web/app/(main)/en/use-cases/ai-design/page.tsx 479c219ac9a94a8f019faea5c33f60ffc965c31e140a50c41cfeb8a1e16b36c3
// input: apps/web/app/(main)/en/use-cases/ai-edu/page.tsx f79bb9aa50d4349caf303f9db522d2f8178ee08a723cbccdf33c7c9e32dfca08
// input: apps/web/app/(main)/en/use-cases/ai-marketing/page.tsx 3926176053beda3e88d658827f53be56834cc91d2d60fede26a840e4f5e78675
// input: apps/web/app/(main)/en/use-cases/ai-research/page.tsx 6edee2b606a5aa827641450947bff8add8ec6a600fc1637ad5a4e6285b0ec210
// input: apps/web/app/(main)/en/use-cases/ai-translation/page.tsx b0cd0bc42dd25f2f61405522ad1ba19c60362ecf67ae7ac30e3624e15e220c6c
// input: apps/web/app/(main)/enterprise/inquiry/page.tsx ef93e43aaa2f0690b23ff61610ffad21a45dd78e364fdc609f51c67c15f91dfd
// input: apps/web/app/(main)/enterprise/page.tsx 762e591ed44e934af31884795da51764bdc56f32ede16ecdeecda1d3a654bcaa
// input: apps/web/app/(main)/exam/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/exam/[id]/result/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/exam/page.tsx 197fbced212bf2223f7d965e9113ad779cb875c6ae2595e1ddcece439a769455
// input: apps/web/app/(main)/exam/wrong-questions/page.tsx 6f3dac924907a03e428905ffe97fb23eb428e6abe748f99eac23c7d364f1d76a
// input: apps/web/app/(main)/faq/page.tsx 5fad33a4eafa13bd5caac018bc72a6de2646d0f3f38af25702c132b038f42d5e
// input: apps/web/app/(main)/favorites/page.tsx 8c2dcf3dd86b9e250735b21dd63dd9eef91ca06e15676a507c3dbe8bfeb91e4d
// input: apps/web/app/(main)/feature-center/agents/page.tsx 2bc49de15b41a0f4dbcf64aa0a7985df1fdd261b17481486a1053fa928c93fa0
// input: apps/web/app/(main)/feature-center/apis/page.tsx 24981d0c39572a31a930fea01a8efa5d256affc290e175c7e8de37b7bb83f207
// input: apps/web/app/(main)/feature-center/documents/page.tsx e3d69ca3a823120f0ebc4f32b7b4aaea52dcf10c926fc08e19f3596f82e04dbf
// input: apps/web/app/(main)/feature-center/page.tsx bd75c2fbfbf8550618be341c09c908ff02f22ac68102527fb912d60fff739337
// input: apps/web/app/(main)/feature-center/sdks/page.tsx 80a7e31acf24e438d7b2e647e9a0cec96e46cafc47b48e894e95d403cec87f43
// input: apps/web/app/(main)/feedback/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/feedback/page.tsx 7b01148635a4bc88ad36d4f05fad41382c0c110d949e03e1fd8b0aba27c561f0
// input: apps/web/app/(main)/figma-import/page.tsx 63c680a27b266f6b07e7b9899d980ac71d22e5550266dc138507dac7506e17ab
// input: apps/web/app/(main)/finance-accounting/page.tsx 4c36bddf3eff3d0cdda0de062979c0f3a44ffa66d52f0fcc74a29f3e8cf3e649
// input: apps/web/app/(main)/finance-ai/page.tsx 432fb7a2ae5fc7198e0fc434f43c090c7f2ba1181c896e7bb173be9d68d1b8fb
// input: apps/web/app/(main)/following/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/forge/page.tsx 47e7e44fe123c56ea885f6dc05a4c27a5f6002ec3793ee2a648e89151a886cfa
// input: apps/web/app/(main)/free-ai/page.tsx de2907f2cfaad64da303f1ecca412a2f86dfd7a5674192004a0c26490cc13ffa
// input: apps/web/app/(main)/fund-data/page.tsx 018bc7f035f6e563902e5dc9c836c72e0465846e18803d86f29a39e97c5c70fc
// input: apps/web/app/(main)/groups/page.tsx c66d5a12c2833ff2fef9fae844320827cc2c3ad036ebf32c27d044077d7bb489
// input: apps/web/app/(main)/help/[slug]/page.tsx d5edce4d9fea817d0ef01c52d6cabc276d819f463e3d377e7b52aa60f3301da8
// input: apps/web/app/(main)/help/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/hooks/page.tsx 7dec5e5a942f0f578e872e65a0221ad9c22343abc54e64744c2fcba47168961e
// input: apps/web/app/(main)/hospital/page.tsx b542f5eebc7f330b9dca99c7c17faad338353f39c365af12f316d2f6f9326647
// input: apps/web/app/(main)/hr/my-attendance/page.tsx 50574e774f72c194656cb20d1df3e6d28ff2d873c22d495f2f6e602137c68e7b
// input: apps/web/app/(main)/hr/my-expense/page.tsx 786761eb1e54b3c760c9c1902f4c28a5d61f452b265926d3e62d2f60d7527ad5
// input: apps/web/app/(main)/hr/my-leave/page.tsx 6301e1d8f8a30742c9c049816d9d3ad2989f0951b66f8766c00c1e7708869519
// input: apps/web/app/(main)/hr/my-payroll/page.tsx f9634216f7e39a6933d4636c18457ccdd24da5613e356049628f5ac91643128b
// input: apps/web/app/(main)/hr/my-perf/page.tsx 7f31778e84eb6b9897e43d6a4fc283c8297dee93cabc27993adb33e78dace7ce
// input: apps/web/app/(main)/hr/my-training/page.tsx 184067804db591c10f7c7d2b0285322be60fed053b053025dfc9e689de213bcf
// input: apps/web/app/(main)/image-gen/favorites/page.tsx 4b1aa6865e0094a67930a8ede7e1ce88d5849d2d16c876cd34c5450023f71e50
// input: apps/web/app/(main)/image-gen/gallery/page.tsx 464200831e2eae97b928b536f276201c953a5f592d1964dfc1de33b8ccae6a85
// input: apps/web/app/(main)/image-gen/history/page.tsx 8fc9618cf3e74515248b5915a98af7e344c6c9b499364c114145c46057c34d8c
// input: apps/web/app/(main)/image-gen/page.tsx 375effc3fa6602c161d201aaccf87ee13869416b06bc3f876875a7dad41f2537
// input: apps/web/app/(main)/image-gen/templates/page.tsx dca1432d0407b72cbf597c936b7d3132af8bd1fab2729d0178ae4116704cf4e6
// input: apps/web/app/(main)/invitations/page.tsx 5311dd9e35b6219b9378f10804b1c022d2db9498e58ce86388759ba1a1659d2f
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
// input: apps/web/app/(main)/knowledge-cards/page.tsx 2d2af80842acc0ca7e6e5ae519de2dfbd2204f7f5aea3735aa562c20a361680f
// input: apps/web/app/(main)/knowledge-graph/page.tsx e27c16c999fba402754cd2c82c27328af8418ac938bad185ba3c82792f48253e
// input: apps/web/app/(main)/knowledge-rag/[id]/chunks/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/knowledge-rag/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/knowledge-rag/manage/page.tsx 4eff046c088933ea8f91ce3c62d063b46e8c1f4cf2eff5155d0512e8d43f707d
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
// input: apps/web/app/(main)/learn/page.tsx 875cfa6268c6a601df93e2f4befcb10a0813cee48d8c2d63431ff5c9728cd7bb
// input: apps/web/app/(main)/learn/payment/confirm/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/learn/review/page.tsx 506d0140c9842f1999752d6f9509d21bee8642c80086509b77f47732b2f77fdc
// input: apps/web/app/(main)/learn/topic/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/learn/topic/page.tsx d3daf7d73448cacdc612a75033156966e874e87734fe6bb70943cb221274c448
// input: apps/web/app/(main)/lecturers/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/lecturers/page.tsx 9f9165cc7230cac0ed53881a58f9ec55589fd6578eebb51d079945fe062c910c
// input: apps/web/app/(main)/legal/service-specific-terms/page.tsx 32c70ee8c0eb93916118c1cb67050a766c32f0ae86b703afb2ebaf2a5c51e187
// input: apps/web/app/(main)/legal/supported-regions/page.tsx 69e4af9dda1fb56fa42e007caac458a15fd3d5390560f332b12377cb4769303d
// input: apps/web/app/(main)/legal/terms/page.tsx b4536b1cdb949410cdbb8601c615bb979693f50b7c6eb60b275001dadc35cc3a
// input: apps/web/app/(main)/legal/usage-policy/page.tsx 5ee054547344e87d802681d3e6703ae483712e0bc179e734d7383e66aa13f6b4
// input: apps/web/app/(main)/letters/page.tsx a5b26c8f1410d10fd53000c10d5d79ae2dbab15ce69bbfc2f1cf5c7144e8a7f3
// input: apps/web/app/(main)/live/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/live/[id]/play/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/live/host/page.tsx 5096315f644ddb2120746d7edf550113d1db57df142b1a24dbfd73f64a3a5662
// input: apps/web/app/(main)/live/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/master/approvals/page.tsx 2d89a8fd2a3dcdb708b6f1e99e132b7d6071ffa3da30f64ccc2ec7925046163a
// input: apps/web/app/(main)/master/page.tsx 299ae5cd351f4ced58acbbc1d3e8c8ff562180b0b8256e0419885d07ad327513
// input: apps/web/app/(main)/mcp-projects/page.tsx 4452f14ab9b442f2061f63d19e3a44ae3753fd48d97464a27268c125ad914130
// input: apps/web/app/(main)/mcp-store/page.tsx a9ef11efcf47ec94485b2a63819f8926d97504565de51988b43faba068b3652e
// input: apps/web/app/(main)/media-tasks/page.tsx 96fb1379ece401ef9e8baac3828ee51bd3eb6ad93ea90924ecf64e6c21fb4b75
// input: apps/web/app/(main)/member/addresses/page.tsx a9cc05357474230ce3492f74a875b02c8349c94797bf5db7de9f9cb11b3f25b9
// input: apps/web/app/(main)/member/coupons/page.tsx b74076a10cc9070feff6fbe39f2bc524c8fba608414a283c83717791ea4ce554
// input: apps/web/app/(main)/member/exam/record/page.tsx 0d7dfd15880ad57c56a551924800038b6e1ae9b42e44ab93bbff60b808216914
// input: apps/web/app/(main)/member/exam/sign-up/page.tsx 0d4f315b4f7aa3aecd1e6e5cb59010624d1f04b43d6560450a80313d5cc028be
// input: apps/web/app/(main)/member/history/page.tsx 52b3145e649790d168a460fbc4865e873f1633ba2d8c720d7eeafc0adb69979d
// input: apps/web/app/(main)/members/page.tsx b7dd43ecbce9f752cf1227a753a6763dbc61827cb3b02129fb371557478b2c8a
// input: apps/web/app/(main)/memory/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/memory/new/page.tsx 6dad5093855c728f8bf8504d2fb6f95df2826beeaa9bc543446c1f54a2485949
// input: apps/web/app/(main)/memory/page.tsx 774ac4b1e26424c8c758ec21a535e262971ac0389b438ba24e83227e88f2fb2c
// input: apps/web/app/(main)/memory/scope/[scope]/page.tsx 45f24d792297b6925101e7a984e03b50505013ccb6531401ff801a5c4d6783f1
// input: apps/web/app/(main)/mobile-dashboard/page.tsx f842ccb24512e07fcec014c94c08af18d0eeb34b699579956b0202688479c55d
// input: apps/web/app/(main)/models/channels/page.tsx 11ba9242bbc3d6f729a9d740170b5322e77c7f9ccc9029327ad1e288fe3939e5
// input: apps/web/app/(main)/models/contact/page.tsx a9de0ff3d0758f63abbaafdb2dc69b8dc8215567c375b35ed4f0447e22933e60
// input: apps/web/app/(main)/models/eval/page.tsx 1abb7d30af37c6df02e71623468859bf6e9d08639dd3cee04e5bdbef60cb1fcf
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
// input: apps/web/app/(main)/news/announcements/page.tsx 311f8707e146d6f90a54f38e68c5e90cf7c6e71eeb28f4d6e82cbfd82c038341
// input: apps/web/app/(main)/news/articles/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/articles/edit/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/news/articles/hot/page.tsx 3130d1fdcf59e5c125d5156a166a0341700ec4b1c14c12fe51268191116b340d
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
// input: apps/web/app/(main)/orchestration/page.tsx 90291de6275220d2a35133f044a15c23ce854bceafdfa76ba78be50ed90916d5
// input: apps/web/app/(main)/orders/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/orders/page.tsx 653930cc94ec3019acd05b0f11c534ead108c08e0fe8b887888af22b4edf3df3
// input: apps/web/app/(main)/p/[artifactId]/page.tsx 425d5e9cdf0d6f782d9cf9d5348d7e026fddb803260b133ec1b3064a35210cba
// input: apps/web/app/(main)/personas/page.tsx 53522b8c5fc61cf8bb058aa9380f8b382f5307741a99f613d77aa9518d070904
// input: apps/web/app/(main)/plan/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/plan/new/page.tsx 92d2682b4633ed92222e769af44df75a271aba4254d67a0b6abc1bb5e85b5bd2
// input: apps/web/app/(main)/plan/page.tsx e7e5a55e2004d24e346547aca2c6cb643b4a9cf4a3395d8a36e67d5e49211f4a
// input: apps/web/app/(main)/playground/page.tsx 8d6d70f445a38e2e17b780a63a6cc354a3aed719a3222ee744a6c1c92f40dc4d
// input: apps/web/app/(main)/plugins/page.tsx 70db38777460fd38bb09b81fb8c84060a6ff146c050cc4c30ab05c7048f2f264
// input: apps/web/app/(main)/pricing/page.tsx 5e5dea890556bdabeda37bcb60beac95f87c99dd370b9e4cadf1be636f7d6755
// input: apps/web/app/(main)/products/page.tsx c2d683f44fe1bdd7ee3fefc13ffb2fc845fa65d3a6df6c647c478fd6dfbf522e
// input: apps/web/app/(main)/publish/account-pool/page.tsx f370ee0cd5b5c598cd09d068b24e06ce702ad67aa704a58b2570415b2461155c
// input: apps/web/app/(main)/publish/accounts/page.tsx 83526df9bd5c9a3aa80ec5000ff1364155ef75121da3be56f0ca8e69f6bab582
// input: apps/web/app/(main)/publish/ai-draft/page.tsx 4dc017fca6bfc345b97a130c11af2064fb2503f0f72d14743d13b2b13c845644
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
// input: apps/web/app/(main)/refund/page.tsx a2a2c476dc6f6462fe63608402c9a0bc4129af18880fbfe010aa16f45d2baf39
// input: apps/web/app/(main)/registry/page.tsx e8049c8dcd7cd5136268f7b267ed8d416964f7a6d0200486451a5b85d2ba250d
// input: apps/web/app/(main)/remote-terminal/page.tsx ee8094697ac3ce3cad15d3eb5341396b30ad5ac71bd7b1018d016894307666c3
// input: apps/web/app/(main)/remote/page.tsx 36f7315b9e14b27f7d033ce2cbeaa1dd491c23658d77615e2042a420121134bc
// input: apps/web/app/(main)/repo-wiki/page.tsx 6c25cd1349f848824b34222ac71da7acdd72b06f5e80be4fa724332bbf6c80bd
// input: apps/web/app/(main)/resources/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/resources/affiliates/page.tsx 328a1d143d0a5cfb197748ca15940ceac786a31ad6d511f0bac8caf1ba7cfd3e
// input: apps/web/app/(main)/resources/edit/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/resources/page.tsx ffa457e9de039f8ad9f8280a8857245303cafa2d7c6009d18db2853be9a10cd2
// input: apps/web/app/(main)/rules/page.tsx e8e317da7b0d071e47801e93643768ce86ada82117db965915294c3ce60bee41
// input: apps/web/app/(main)/s/[code]/[[...pagePath]]/page.tsx f2faa58dee17e642711bc6a249c8d6e7e8f6b5bd497ed8798a2b6cf71e39c0e7
// input: apps/web/app/(main)/sag2/page.tsx 47443f3ded2516cda882b645c5a21d657279a29f029ee8a4fa283ce6ebd21628
// input: apps/web/app/(main)/schedule/page.tsx b04dcde9ee23faf7e5a7ef266f0242fc84acb0ac0a30c65bbb2798f64e23ecc5
// input: apps/web/app/(main)/search/history/page.tsx ee36c2be612a54304723ab1152e0eb8d6cc8a98b0487c14e06fe018d7fe00b34
// input: apps/web/app/(main)/search/page.tsx f14bc1ea83761837e9e0815dc1b5a6188758ccf116b5b92de1378223fd23317f
// input: apps/web/app/(main)/self-media/koubo/page.tsx 943e3f8c6c2af9d62b4cbbeb8315004112e7d581798827c87e7ca409545777a4
// input: apps/web/app/(main)/self-media/wechat/page.tsx 1f90f535c577050f43a7063946f73906d54be12cbc16979a6261918a13db8209
// input: apps/web/app/(main)/services/page.tsx b54ca5c46d6700ea0fd78c5cac5efde5d04098a2be51feba7d745667d6dc7c8b
// input: apps/web/app/(main)/settings/account-deletion/page.tsx 588700aa82065227f9851310ae40c137157177faf2cfb4d326378bb7f37898fd
// input: apps/web/app/(main)/settings/agent-security/page.tsx c91b4c562a7cfd13f9f5036a8acfda971fb6dedcc574b5c675cf43e19e4e2598
// input: apps/web/app/(main)/settings/api-keys/page.tsx 57445d6118f4572c60492074166b684c5a9198415ec4cb547e5233a557ebbc23
// input: apps/web/app/(main)/settings/authorizations/page.tsx 2381ad45fa09e3acd279da772b02fe5a8aa46ec877225c63fea7e187fb08a90f
// input: apps/web/app/(main)/settings/billing/page.tsx f08059287513256ec36b5852920e52921acb267c4e92ab167e5c205a579cff89
// input: apps/web/app/(main)/settings/connected-accounts/page.tsx c61d416657fa36088d2b08e515eac1520a0f094ed88d1c28c103a2fe40b6b57d
// input: apps/web/app/(main)/settings/data-export/page.tsx 68169134ee7ba397f62457497c3691a53f130e67d28e828ad7b302ec1aa7bbcc
// input: apps/web/app/(main)/settings/data-rights/page.tsx d98118d9aa0ecc779dae9d7ac2c7cea5a18155dee5a4efd2241e22da2b9527b1
// input: apps/web/app/(main)/settings/devices/page.tsx 1206a7074194088df1d3cc36e4c87d357efd74670b2a5add878cda1c7fee7893
// input: apps/web/app/(main)/settings/gateway/page.tsx 9a4af6b9d0326cb5f4932d490e29c44bfe79fe6a8ba8c148c3e972e74a8c9807
// input: apps/web/app/(main)/settings/icp-record/page.tsx 6524629dc5a9d07d534922c7c447a7ad8e5f18f3fcb2540fe5a81bc69c287d4e
// input: apps/web/app/(main)/settings/import/page.tsx b07a7fb34e7ccc7e0a230ee4c1bb74d1ae132950770af97812158fef296c1a24
// input: apps/web/app/(main)/settings/llm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/settings/login-security/page.tsx ca0578a1768280545771ec6cda8fa718115dada5c078996d19b0d10a711aac3f
// input: apps/web/app/(main)/settings/model-record/page.tsx 488b25e709273e8adaafb8b163a3871bfd8748ebf343a2b2b30c89a8a5d7156e
// input: apps/web/app/(main)/settings/notifications/page.tsx a2e6c91c6f0c2bac86923d9c3cbd5eb00b4b631c667a873e9bf77a3d48ece8b2
// input: apps/web/app/(main)/settings/page.tsx 6bf0c6195f8703cc841b88a509bb039e59f6c3283bad04816cad7129c8bd754a
// input: apps/web/app/(main)/settings/preferences/page.tsx dac500fd3146c35ad5699d5167c16ed94b60fd8584d3b234627f1e57980efaaa
// input: apps/web/app/(main)/settings/privacy/page.tsx c0cdd548fe183cb7cdd242ce147de153d632ce6f1ef748f1d49f28ada8860fda
// input: apps/web/app/(main)/settings/security-log/page.tsx 9f107e7b7ecb0448d2c26090a5f716beaaa0d060b8041ff686b40a1f16939a3d
// input: apps/web/app/(main)/settings/tenant-apps/page.tsx 3773a024b55f57cc17295ec4926ac1c7d7149483658e1688f632a7a8aebb5b4c
// input: apps/web/app/(main)/skills/market/earnings/page.tsx 933c5383bc4e139725c4268aedd8c5c77d092f1de51abfa38071b990287586b8
// input: apps/web/app/(main)/skills/market/page.tsx 5103e439cfe7c1ca45771f31aee6db2642d127ad1b2d4367d1cccf11a36b2a84
// input: apps/web/app/(main)/skills/market/purchases/page.tsx 47af5221ac81c8430d6ef4a1a1bea3e604d5129b0c883f099e641ee4ec857767
// input: apps/web/app/(main)/spec/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/spec/generate/page.tsx 5822e6a80ec88251d71a200b2221a659be64cd51caff8243e7b9d218c39d6898
// input: apps/web/app/(main)/spec/page.tsx ae668c13c44d063a808e09ed0ece35eb7d8ed1e369224e7e15129863c76ff66b
// input: apps/web/app/(main)/spec/templates/page.tsx d3e75062c9f1874bf21a511eef1119a52439a710d6e2b65a588763c4d513c275
// input: apps/web/app/(main)/sponsor/page.tsx 68880f94f6ba6021dd6f4353d3fd40a8b20ed6a6fa2dd24738f63b42aa01a3cd
// input: apps/web/app/(main)/stock/page.tsx 40e5b411520c61f620b5c2245cbe18460357b6089c7f28952aa393eeceaa5cd7
// input: apps/web/app/(main)/student/certificates/page.tsx d96c1a752e1c4310d3745d31b4796e06d0bd25b26fd877f4552d79a93b55915b
// input: apps/web/app/(main)/student/my-articles/page.tsx e0809c09a745039b383c8fe8ba18126b02592d32f67f502423ac8e7c6263196a
// input: apps/web/app/(main)/student/my-asks/page.tsx 47c28aefa89481b70599c60f11faaf0d637fce6ab2d059e8995a43d2ace79dbc
// input: apps/web/app/(main)/student/my-circles/page.tsx 5a65ba148418e28b51e260ad86a118f6c55bed0d8ba6040e9d513af8824faad9
// input: apps/web/app/(main)/student/my-lessons/page.tsx f88a548ab334795667810bad6717699b1aeec4f797607c8b30c8f61b960b8580
// input: apps/web/app/(main)/student/my-resources/page.tsx 18b8406c84fe8065bbe4e543d7dcbd47bac1c62ef67536c00d79e7c882c3b0cd
// input: apps/web/app/(main)/student/notes/page.tsx ec33b5bd8463bb58a33a37fead3a0cd961cfa335d77cd4aec8efc24d683ef361
// input: apps/web/app/(main)/student/offline-records/page.tsx b59277db87cea83ee461790a5d16d253adc00ee589db88942db4ec9dd8615a9f
// input: apps/web/app/(main)/student/page.tsx cf849226a3eb3926261b94d1f5ee9e15ce3013143bd6eaa564cc22faf8dbc5d2
// input: apps/web/app/(main)/student/papers/page.tsx 72112f37e9f9b3424f5835124ce31b47fc30bd812d397d588c6abd5d4b89d92f
// input: apps/web/app/(main)/subagents/detail/page.tsx 984254f7629aa023a7c03c41296bd1170dd8a986e7d14635b8beb70d4b844a35
// input: apps/web/app/(main)/subagents/dispatch/page.tsx 7d0c245c228a3b45f0e2121930c77fc483db0d10b6ce23f60dce559b28202af5
// input: apps/web/app/(main)/subagents/page.tsx 9d59562c95b8d52722e9e185c812bfa1f01932e47667723becd08328d08ed847
// input: apps/web/app/(main)/subagents/topology/page.tsx 6de589b1c02d2d273e099990d070f03261b69b9efad6ab83f74fe2e9e1da61d9
// input: apps/web/app/(main)/subscriptions/page.tsx dc7f86b1a593bfb9942eaf89afc86c90f6f692cd2056799e1fa3305bcd5adec6
// input: apps/web/app/(main)/super-agent/page.tsx a7ac61b0f19dbca81a2a50e95c832ec307ea24f4d460a0b05d5e81bb60aa561c
// input: apps/web/app/(main)/support/page.tsx 41bdec039e468b9c6e018f641791d62f182432db3eb3a49bdc9e035d1c04756d
// input: apps/web/app/(main)/tags/[slug]/page.tsx d5edce4d9fea817d0ef01c52d6cabc276d819f463e3d377e7b52aa60f3301da8
// input: apps/web/app/(main)/tags/page.tsx 03bc532b0eeb5f31da3bd0bda3073472665346026df7c113a519a24ff24da63c
// input: apps/web/app/(main)/team-knowledge/page.tsx 19f1a94c98a283125e4530402672d3abdac4c969bd7e1474a4c57c93dacefefc
// input: apps/web/app/(main)/team-memory/page.tsx fa2827f17da1ffe3b70bf01aceae88b4888a1ca5629d0067fdc4035e33284693
// input: apps/web/app/(main)/teams/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/teams/page.tsx 0aad5eeb9f48182e703680233b5ffd74c48722a537d322fa2e79655a171a762d
// input: apps/web/app/(main)/tools/exchange-rates/page.tsx 8f005db110cd43e892241bbba57c0e7f62db59f082b75c59b59dfcae096cfdf3
// input: apps/web/app/(main)/tools/page.tsx 5ecca14027a0bb6fe56276f47fde9a6dd06fc80e628c523ae6335b2ce9a49791
// input: apps/web/app/(main)/tools/pdf/merge/page.tsx 53f3aea1eeddbd25d01c039f2d154f2dc33391b8ed7833e86eada6511c66c1ad
// input: apps/web/app/(main)/tools/pdf/page.tsx e82f5e57e3c59cf5f667dadd75eb4d7776b961632db48a4e4468a917418e728e
// input: apps/web/app/(main)/tools/pdf/split/page.tsx 1b2dfafc19420a596a4a7469ab37e8c3bf856af4cfd47bd239d8bd4b59023b8e
// input: apps/web/app/(main)/tools/pdf/watermark/page.tsx 6b4ac3bc37753606bc47e7aa74e2f51305b65f0391fe22580903cd8eacf47329
// input: apps/web/app/(main)/tools/voice-stt/page.tsx 1df0fea36b021c8c0a23e8d50281326ba38c0c8b974c95704eecf71de1489386
// input: apps/web/app/(main)/traders/page.tsx 0d6dc1d34d8c81df82e6ef84e1d259cd3309951b6cc61c183318083c99c59dee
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
// input: apps/web/app/(main)/vip/enterprise/page.tsx 806ee3a97fbb697fe0b6570fcba96160f92e2391b2f3ecc9b74dfc04f0635d5d
// input: apps/web/app/(main)/vip/license/page.tsx 1833886c3723f477b6dadd5216a51aec67525b8812d20a2f41266bea53007e0d
// input: apps/web/app/(main)/vip/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/vip/referral/page.tsx a0c59c7b7ea13c025953339038b5e63e1c4889f9533552e7a0c658fb1d78e3d4
// input: apps/web/app/(main)/vip/refund/page.tsx 370a35008f2e7725fc536d4e88c3846e998d2fde4545b2e7b853037fbf63fe10
// input: apps/web/app/(main)/voices/page.tsx 6228c0502513f35a177c92cfe510048904ec74859eceb378bfe843b5f3667e6b
// input: apps/web/app/(main)/web-tools/page.tsx 5d5d35e1426cb8ae4ace428ac2fce003ad5e783399bb562f8cd251690ee0b95e
// input: apps/web/app/(main)/workflows/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/workflows/instances/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/workflows/page.tsx e0a788476265d64b8308ec9e2dbe7f7779355949c4db57cbcd9cc3ff76d21ead
// input: apps/web/app/(main)/workspace/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/workspace/page.tsx 35b8df01a9a5d528a4250e522027330235338f4ca288b6109f86b3f77ef9893d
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
// generatedAt: 2026-12-22T20:19:02.048Z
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

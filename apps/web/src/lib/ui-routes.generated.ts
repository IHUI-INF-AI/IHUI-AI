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
// sourceCommit: a13c3ba68363a3b4faee3c5ccf8b831f4ad9263c
// inputsSha256: 0e597992f4f13e6c29b40d58b6e98b0dc3989022685710b8f793c72d60b1d75c
// input: apps/web/app/(auth)/apple/callback/page.tsx 89fcde351942f1e6cd19e976c3fec39222e80a77396a1d413d16f450d9f95cd8
// input: apps/web/app/(auth)/callback/page.tsx 5c520fe4b95ed2f55bc6ec9b171f5cdd1deab6834238931021082337e3fc26dd
// input: apps/web/app/(auth)/forgot-password/page.tsx ebf3e4b50c09d9871131b9fbdc5cddb79c0f9c73bc5775c5ce56dd08a0fa2443
// input: apps/web/app/(auth)/google/callback/page.tsx 778afef2ebe7dc574ecbccd2167821beeceafc85382cc082b3f6786d2c6b75be
// input: apps/web/app/(float)/company-float/page.tsx 1515b9021bc311a061e16918b71166f58fb35c5a26f96ee554f4c64e5f095adc
// input: apps/web/app/(float)/master-float/page.tsx 6f610195d1a14dfe72671514bae1702a0f90fbcf322bc37814002dc7e87f9185
// input: apps/web/app/(main)/a2a/page.tsx 058bb14ac9e417e830b183a4492b5346f6a637ff9b39e9b6a7044cfc495de753
// input: apps/web/app/(main)/about/page.tsx e2c2819f124242e0d4e48cfb809c9e76fc2cf39369040d9f8ca6f60c45246666
// input: apps/web/app/(main)/account-pool/page.tsx ef5a246828dace8265597141e00a5d8c1d9c1ea7ef807f868185eb2d33b6392e
// input: apps/web/app/(main)/activities/[slug]/page.tsx d5edce4d9fea817d0ef01c52d6cabc276d819f463e3d377e7b52aa60f3301da8
// input: apps/web/app/(main)/activities/page.tsx 4f4cfe1ac8f1be3faf4f60fe545fb9d883618f621f9f62b377d7b4ca05be5189
// input: apps/web/app/(main)/admin/agent-rules/page.tsx 096975b535d1cc5e15ad8983b32e0eba075c77722195fefd176731f33c7068a7
// input: apps/web/app/(main)/admin/agents/categories/page.tsx c59f6271ac4c398dac422017a797658b82808e68b129963c9af35b6bfd0c6ae0
// input: apps/web/app/(main)/admin/agents/examine/page.tsx b853f295ce48cab98875710b648b8442825c1660d4b8b6e166f63416c2b12c68
// input: apps/web/app/(main)/admin/agents/page.tsx c8834f6ec5fc107e2dba8244a32c540baab4fc0eeb5d2f66a3e7e0dfe0c48bcc
// input: apps/web/app/(main)/admin/agreements/page.tsx 1e03efcbd0e56db9cc61fc79c661c9505d41678d1546c262b1b68d2a0c81bc8f
// input: apps/web/app/(main)/admin/ai-cost/page.tsx c91030bdce55205ac491b8f4b1e8eea7ddd692c55fb8536c68a5d3c98e055ec1
// input: apps/web/app/(main)/admin/ai-feed/page.tsx 825352a5dcfd4d90f43a5b2c4cd6d6ab0a32c1e32ab0f68087f44a4768fb36ba
// input: apps/web/app/(main)/admin/ai-metrics/page.tsx a3ea7be7785517f88b14858bf24d2171e4712381001ac9cd9e45db84c6a30265
// input: apps/web/app/(main)/admin/ai-models/page.tsx b83e54f9cc0e6ed4e2a63d5b0665e212303f4fa88bdb2f0aa36f79dfc60c1938
// input: apps/web/app/(main)/admin/ai-skills/page.tsx 2492bba2d1dee446f781d7d70c31c84d92371abc7911a220a34601fd8c58cd68
// input: apps/web/app/(main)/admin/ai-world/sites/page.tsx 42bb7146a1c2c5aaab03166ef9879802d95d1567240c86620a1e1588cc7c213e
// input: apps/web/app/(main)/admin/announcements/page.tsx 325cd303a3ad69aa70e4fe665c6f71ec41dbb74f4a1d146606dc7086ce920bac
// input: apps/web/app/(main)/admin/articles/page.tsx 439aaa1ad7cf789e20da2e0367a32b86c415ea446a4607aa020b1171dd60c97c
// input: apps/web/app/(main)/admin/asks/page.tsx 960542076d7d78aee6aa6cdacc422cce82d1d07a7cdbb58973336bb6598e2d4b
// input: apps/web/app/(main)/admin/auth-user-vip/page.tsx 46a7ce1fa8607cd1ddf04e62e9bb39e003e1cd11e13ed583a0a95cda756d1747
// input: apps/web/app/(main)/admin/backend-health/page.tsx c636b5d0214c13e9a452b0a08c6bda25f756e37d034899c84242442f8d2f1296
// input: apps/web/app/(main)/admin/backup-jobs/page.tsx 0faac883d6dfaa9e496cb8f55a4185d06e1bcc63879a07ee61478885f4f2737c
// input: apps/web/app/(main)/admin/behavior-analytics/page.tsx 4121d2676bbd88f87dce44271e052c8f82ab45714af0c2cc1e2eb27957ab3480
// input: apps/web/app/(main)/admin/behavior/page.tsx b63d93820104131fbf93d0fad95272e89464bf8be0dbe2b74a8a389d3b526c70
// input: apps/web/app/(main)/admin/bi-dashboard/page.tsx d5aeb30b70eeb0bcda83de5ea2fd4dd705d00367e1d169b11040c5a3a0cc7f35
// input: apps/web/app/(main)/admin/carousel/page.tsx f2f1fa6c50e93f3b4b121a224aa316da2e4281ac822ebd84f22943f28c83e6d2
// input: apps/web/app/(main)/admin/channel-quota/page.tsx 22e7435439f88f78701093dfd51e3436d5f86cbae6966f508f6550a8bb8e4323
// input: apps/web/app/(main)/admin/circles/dynamics/page.tsx a135290a69e9ca325b6fb7b25b8984813dadb9f45fb54a44b15584296b5caced
// input: apps/web/app/(main)/admin/circles/page.tsx 290d6969837c4f282438d495c90345cb6e64ecd64950b9b5a4df5e8e547f4bc3
// input: apps/web/app/(main)/admin/comment-logs/page.tsx 0c8a5cc4031a5757b72f114f3f935fd142219a89fa4e61a39cbcdf5f895d7b74
// input: apps/web/app/(main)/admin/comments/page.tsx 157aea6e336c0ad754517d02f73aecb0f9ae5abd9cb19c9fe27d56415a8373e4
// input: apps/web/app/(main)/admin/configs/page.tsx 5aad4fb7772451ed091dca2103773b78c860b0623fd7374c1a25876203c71cfa
// input: apps/web/app/(main)/admin/crew/[id]/page.tsx 0cb265cf2917bdf5ffcf0ef2ce1a49b6bef705a49958a57159cb48356ded129d
// input: apps/web/app/(main)/admin/customer-service/page.tsx df6d117559839c06cb16d904145bd91776b841e8d35a1b6214949bc0194f266b
// input: apps/web/app/(main)/admin/demand-audit/[id]/page.tsx 0cb265cf2917bdf5ffcf0ef2ce1a49b6bef705a49958a57159cb48356ded129d
// input: apps/web/app/(main)/admin/demand-audit/page.tsx 56ecd9eb1f52f8999442297c1975093e3e49be0d4e64c66dafc03896c380878f
// input: apps/web/app/(main)/admin/demand-square/[id]/page.tsx 82495d848e1a2884e2cb3ac06bc1853bbdfb680ac9ae475919d832c25d497443
// input: apps/web/app/(main)/admin/distribution/orders/page.tsx fe4c286bb136ec9cff8b83d2b9e363fb372adc552fca014406def58057559712
// input: apps/web/app/(main)/admin/distribution/page.tsx 079994adf80fde00cc661618bfaa3d1c51f15d0407f76207afc5ca75f29c509c
// input: apps/web/app/(main)/admin/distribution/rules/page.tsx 314ff1b73aa7e5ad9614ab2d5e22624e0768f6aa3815460af1af01a2c59e208b
// input: apps/web/app/(main)/admin/distribution/settlements/page.tsx b2ed934a5f2e39402484dacc9fb2500547fa07ba83017f66f55efc5a9417a9bf
// input: apps/web/app/(main)/admin/downloads/page.tsx f02dbcccc937f3912f21ef10555c98da47fcea2aa36166e07bbb9c4f4e80b5a4
// input: apps/web/app/(main)/admin/edu-settings/page.tsx 8da0c05168c741a99186ff2656f80ec5c47991cd394b1f5e0b65a19c9b5811ac
// input: apps/web/app/(main)/admin/edu/answer/card/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/answer/online/page.tsx 18e1c6b605725ac7c665ca32538b337987a017b7847ebe20fc2478a09e3e3171
// input: apps/web/app/(main)/admin/edu/answer/programming/page.tsx 5afb30d5fd1d64c475ec4413f70d291c28587620bcd544a8543a492d6b002c17
// input: apps/web/app/(main)/admin/edu/certificate/issued/page.tsx 36efbd367c7011f4872bc82bfebc811c748c19c0ce5ac3aae697740292772956
// input: apps/web/app/(main)/admin/edu/certificate/page.tsx 1431e592246acc4295130c24857d62921fcf7d56aa394fd665fc884cf7cca8f9
// input: apps/web/app/(main)/admin/edu/certificate/templates/page.tsx 9ce74b9b14c018945cae15e1d40aa754f5fee0591a4730b168a6e2a24ce736a6
// input: apps/web/app/(main)/admin/edu/class/members/page.tsx a50bbad393b638bf5571eb5b18d8f8bd72b51e004f88cfb4211206683e43118d
// input: apps/web/app/(main)/admin/edu/class/page.tsx add135c0f106922f2164e3b2fa574f8ffb813f1474be3e73f1d8766212efb518
// input: apps/web/app/(main)/admin/edu/class/schedule/page.tsx ca56d47c74d89d1e78eeebe89e854e98ffafdfbfb14bd6aeb85c55d02967ae37
// input: apps/web/app/(main)/admin/edu/course/categories/page.tsx af69f008a96f60869148670ebb6783edc487acba7b9a1289310bac3f0920a2e9
// input: apps/web/app/(main)/admin/edu/course/chapters/page.tsx 5a1efb362a707c230cae7de56577165e8bcc4754d5b93f35596d58079f3a6af1
// input: apps/web/app/(main)/admin/edu/course/page.tsx 7f759e28ef6d21d944daef239938504efaaf80cf946ee4a4dc8dbb7236b44820
// input: apps/web/app/(main)/admin/edu/course/pay/page.tsx d54757341de6ef32017019676be2dcf600d759ab9f8a2a5298d33e14dc812cc0
// input: apps/web/app/(main)/admin/edu/course/trash/page.tsx 6dcddb4533b629e1e46a348ba81c3932d14981bcfdc6fa059db01929edd0555c
// input: apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx 6492558aa6289995e060db0384adb1c5a8ac811c893d0252b3ab012ed326ae51
// input: apps/web/app/(main)/admin/edu/exam/categories/page.tsx c78acb78d10267ade1c4719c4a36b0d18df0233057207ec9a4a11803e04b0102
// input: apps/web/app/(main)/admin/edu/exam/grades/page.tsx 6d8a72e7ad1d7d190f8ad8c27f1cc172e98b38424714f4d3f83d2248e6825316
// input: apps/web/app/(main)/admin/edu/exam/page.tsx 6ee61b1c72160efe4932dbe9d1dd328f33c8b8d4a6eef02d9294699a595eae76
// input: apps/web/app/(main)/admin/edu/exam/questions/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/exam/ranking/page.tsx aaba7fcdb298916a69cfb9f21b0c1b836e76e8124a77316bb3c21c98d26a5dbf
// input: apps/web/app/(main)/admin/edu/exam/records/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/finance/invoices/page.tsx 6349f3795d688461ddfe4b75989b05cf9129ee3f82e563e1ef0fd09e119b2977
// input: apps/web/app/(main)/admin/edu/finance/page.tsx 1441f1df4ba5c7b1bc182f5facd5a46635a6b5c0aa95bd175b3ed4adc5b6748f
// input: apps/web/app/(main)/admin/edu/finance/statistics/page.tsx 1f710f17002231c614e95fe4b9917a725e59f634b3cec36e2b24c2b100de8568
// input: apps/web/app/(main)/admin/edu/learn/community/page.tsx e66df4929a137b02adc58a27786820ce9e5bcf73c698aecadf3a78c532ba5797
// input: apps/web/app/(main)/admin/edu/learn/homework/page.tsx b31fe20edad76a878030f13237b79b701f3c1c0f69dc6ce477c3831a8b8b4d6a
// input: apps/web/app/(main)/admin/edu/learn/maps/page.tsx 2c95e9130c0f3453ab07a32005c182495dee917470c2498130e952b2dbcb0be8
// input: apps/web/app/(main)/admin/edu/learn/materials/page.tsx 2c002d4e2f7f50204253c7dd90e247534f9867d5a399982cc096251753668c73
// input: apps/web/app/(main)/admin/edu/learn/page.tsx 2f8ec5d4153ee774834aa716dc35d3aac4a7685f26a8182215e12f6a56f70eeb
// input: apps/web/app/(main)/admin/edu/learn/recorded/page.tsx 11be391c329b07a97a990a74b1953d7de744d951e8a7e4d5b00868588aa06e62
// input: apps/web/app/(main)/admin/edu/learn/records/page.tsx 912ad62d5260d17c907293062de6952b7ac0ee645a6ff1fd6f8616a5b30a45b6
// input: apps/web/app/(main)/admin/edu/learn/remind/page.tsx 2608dbce938862fcc6eba28a06a000713a4e333a94239491bc4ba39d2f0c9b7f
// input: apps/web/app/(main)/admin/edu/learn/topics/page.tsx 922ac01a68bca5e24f106258a24e3c80db33be825d1fd811713f5af01f2076b4
// input: apps/web/app/(main)/admin/edu/page.tsx e07b593c569c009d1d4d6cbc72906b967568e3f6b756878821d2b603b29efd4f
// input: apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx d287f50af10271aa989c91a0d29682def228a91b8d60d352d10aae14486161a1
// input: apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx fa859e576b01027c93f75e2bdeaea10e9a01729c9965450a770acae72c1a3a91
// input: apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx 0be5b83c4ab21eaa0a109bd37ede87e8f772829ec8588e96b2a2b435869292e9
// input: apps/web/app/(main)/admin/edu/reports/signup/page.tsx a969d07fce93baf202770961ba75c9d1d909ea773e866aa1ff0f312eeb152b74
// input: apps/web/app/(main)/admin/edu/student/detail/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/student/levels/page.tsx 8c40d76ad4cecc015ab7949f02c3e6d1e56734d20079813adcbbd7d0fb555dc5
// input: apps/web/app/(main)/admin/edu/student/page.tsx 42045d0328135b102871cfe2f5ef44329d8b5d942106e40308f763b34547ba68
// input: apps/web/app/(main)/admin/edu/teacher/detail/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/edu/teacher/page.tsx b51092d2b45ea7f49025ae02f9cfe6c436655af37d291670766c6948c07018d9
// input: apps/web/app/(main)/admin/edu/teacher/review/page.tsx c280069cb4e9d2e9bdc123078988846ce4b86916cab5c8ad28e55bb3bd21c0fc
// input: apps/web/app/(main)/admin/exchange-rates/page.tsx 967133baa041a63f7303d2156e2afca89f177572005931b657d30f17200624bd
// input: apps/web/app/(main)/admin/feedbacks/page.tsx f4fc8342447c274e0c79fd295180f7afc705990159d92a901d271327bf2b297f
// input: apps/web/app/(main)/admin/fiat-account/page.tsx 31989e150d8600992fc104bbe1d222ed504672576cdca71ccbb6b3ff236e484b
// input: apps/web/app/(main)/admin/gen-apps/reports/page.tsx b91c144a62f84c36d7dd5bd314c7b0a8c9dfbeaf087a6368782d87b5413815d8
// input: apps/web/app/(main)/admin/gen-ui/ai/page.tsx 6031e3ae8ec96b24504fe0aa8a65269945ecc06d716b967591f88dde6e315fe2
// input: apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx 3319a54e00b0d565be3872c2d2a2018ac4e73dc925cac5425d732a6ffb5a1909
// input: apps/web/app/(main)/admin/gen-ui/drift/page.tsx e11d22f83b8609251d6f9345b6cd0c765151bdb201fe9d11f3e837573df49455
// input: apps/web/app/(main)/admin/gen-ui/page.tsx dc3da4ad78cfefe3e2d5343ad07ac0492143a50ae3c126e61c203ceefa79b6e6
// input: apps/web/app/(main)/admin/gen-ui/preview/page.tsx 07ac5b7b258997a66d39359b4e6eacace772c3bdd11a5d9b41160087d2b37bce
// input: apps/web/app/(main)/admin/gen/[specId]/page.tsx 7e5bc747fa1beb1bdb478bc271b180bfda171826d13fa6ebb7c9004452bc68f8
// input: apps/web/app/(main)/admin/hr-approval/page.tsx 766ffdb4dc1e8a05d427cb5d2bf5ef556d02dc3e6dcb73a01ec42b43107e85e8
// input: apps/web/app/(main)/admin/hr-attendance/page.tsx b242f6e7bc3f6e8804fe4a0a1e16be03cf9ad6c260aa254ae40476b535f1012a
// input: apps/web/app/(main)/admin/hr-data/page.tsx 68f621558f630425597d2dac9fe9f2fa6d30b8b116bb41c9d43dacfd002d072c
// input: apps/web/app/(main)/admin/hr-lifecycle/page.tsx 8f898d4116d2f2dc887f8e8127f9562e003faee8e06918d77d6d80ace7aafb89
// input: apps/web/app/(main)/admin/i18n-dashboard/compare/page.tsx 7adacebb7f5c8d8e3c59e802c7bdcb5a8733f35d8a658731fcd5b8546363054b
// input: apps/web/app/(main)/admin/i18n-dashboard/missing/page.tsx 5f2b7021448b70bddb9ac3d235abd135b5295b779725149bfb137851aed09d26
// input: apps/web/app/(main)/admin/i18n-dashboard/page.tsx 8ea6e9e9cd81164bd6210315d7f76f49023dc1b8229c56a07dc1a91ffcddc149
// input: apps/web/app/(main)/admin/im-channels/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/admin/invoices/applications/page.tsx 0e0fb72777c6e67bc572d2b9d3935a4e08f92fa2d5cf5848fa61cd4a3160517f
// input: apps/web/app/(main)/admin/invoices/titles/page.tsx 1f48b22d22c3405ddc9264957893e2b334f7205492c36b46a4ffc450032ee486
// input: apps/web/app/(main)/admin/live/categories/page.tsx 79a1cc0d600581d79efe1e5eae26dda54b56022bb74b0c14a35dc2d30e72a892
// input: apps/web/app/(main)/admin/live/lecturers/page.tsx de44e676bb6daa97c08d914695312a52b7466680117f52f79d9729969725fef2
// input: apps/web/app/(main)/admin/live/page.tsx d9c214fb45651341663035d9a27cdbc8432f7430da67aa73479adaf94cfc436c
// input: apps/web/app/(main)/admin/logs/page.tsx 0f04ee04dda5c21a8134f2bc2bc9dd526ccf17f2d15b1c846db79edbcc795739
// input: apps/web/app/(main)/admin/lottery/page.tsx 978970fa3d44ea988055e7d1f8f69fe7f7fae38792630fa66633381ea0114912
// input: apps/web/app/(main)/admin/member-groups/page.tsx bad7881f54454579523c3cbb3b25b890b01ed87a85431893ab59dec3a97a2d80
// input: apps/web/app/(main)/admin/member/blacklist/page.tsx 5e46d94dd5500f1e776871ae8401b99fee52c0c192341cadf7dfa4eb4372ba42
// input: apps/web/app/(main)/admin/member/companies/page.tsx 67091ee6e33d6dea0cfd628fc0d5fd068366bc44bbd01a9bf48c204e80a0c7b3
// input: apps/web/app/(main)/admin/member/company-types/page.tsx 485e19105d2d352709b9e2883d533847a9e952064c960fc0fa2136ac93f7bdf5
// input: apps/web/app/(main)/admin/member/departments/page.tsx 0a22c671e7bf435878d6e5b1f03284cbed6aa057516e01f7d1e3d034d839a6e9
// input: apps/web/app/(main)/admin/member/logs/page.tsx db900c5f2d5792af946aadfdcc22ae41187c6b29d10e9e061b15d17bd06899f7
// input: apps/web/app/(main)/admin/member/unaudited/page.tsx 32f785dccca72d8f3215465e54d6851a965e4b6ab75993a7fa57e70a450f273f
// input: apps/web/app/(main)/admin/members/levels/page.tsx d247c941cbcd11186406565d228aa17c55f56e05657fc4382f9d2f12908bf13e
// input: apps/web/app/(main)/admin/members/page.tsx b7b4600ecfe27f9594f70e486379ea876f0b58dd5715b2069b8cf46a5fc08eba
// input: apps/web/app/(main)/admin/menu-permission/page.tsx 57a94bc9dc9d7c224e68b0cbca47d208f3bf4c219bd81c294dd6d672996b6ee7
// input: apps/web/app/(main)/admin/menu/page.tsx 3348397b52000cc5857493385e0f8dc722dbd15c2671abf73be627f32f1dd5d8
// input: apps/web/app/(main)/admin/meta-learner/page.tsx ae57af1e7d4a18f01ef39b161cae8c99c3c103e7fcb742bc912afb9d577b34aa
// input: apps/web/app/(main)/admin/model-pricing/page.tsx 74aa031e9bbe4f698ec9d9c25d8d98e1917342665bf0b775ce5a6e255842997c
// input: apps/web/app/(main)/admin/monetization/page.tsx 1ce2040ca4a960cedff7b37064fd3e2ec46bf7ca631893c58d715919b489edc1
// input: apps/web/app/(main)/admin/monitor/alerts/page.tsx c18efffe1116be93c377b9d7a3b69c0633291f6387f17363fc3a32d05c163abd
// input: apps/web/app/(main)/admin/monitor/funnel/page.tsx 293df7da9209651f477517b8759bf47ffd4b4774ac43a5b717bce35939f552d8
// input: apps/web/app/(main)/admin/monitor/panels/page.tsx 14149ceb89a704e1f5b73d729c70df15f77adf1770bd9bf713ae7b51a40ac8af
// input: apps/web/app/(main)/admin/news/categories/page.tsx 1d75475391850a660290ffd021ad2a140f4c84a6418ef73a9a9039d5c698e26a
// input: apps/web/app/(main)/admin/news/page.tsx a6c1938ac7b1d02d66122329c63325ce446585f5475f3851e76ac9f3de6dfce3
// input: apps/web/app/(main)/admin/oauth/apps/page.tsx afdb7605256e8e30821bbacf855da9ef2f5bdf9437b7187dcaa0a89c309b5992
// input: apps/web/app/(main)/admin/oauth/audit/page.tsx 73e6dc0a36fb29920f6b3ae126838a47ab1e032ee1e858638023a57bcd6fc409
// input: apps/web/app/(main)/admin/oauth/tokens/page.tsx 885838b6b1e1044a642f6af5e09d17db42dba912271fdc049e7a98d409372a8a
// input: apps/web/app/(main)/admin/online-users/page.tsx 2afe046256502df89362a0334bf3a62c1692d57f240440cf792c9146dff78d29
// input: apps/web/app/(main)/admin/orders/page.tsx d32a7f005e0e5feb234bb53dda3833c62fb65d45354291c4788b942563977681
// input: apps/web/app/(main)/admin/oss-config/page.tsx 622c58aa85055ad58047b1c42979172487bd2817cf9142dceb348e60188dbed0
// input: apps/web/app/(main)/admin/oss/page.tsx 50cfa530477c164a57b4d67fa6781eb648d10d6cd3920b19ef9950cd7f699922
// input: apps/web/app/(main)/admin/page.tsx 4b55a1c1124940a87cf5af9a95bf55b93fc813a10eea4efda33232ebf6384420
// input: apps/web/app/(main)/admin/point/page.tsx 807d42ef64baae5037f020b888e19b2ca54cb973aa339edb21af82363cab4e5f
// input: apps/web/app/(main)/admin/point/records/page.tsx fa65f981d86a50c26f96c039b20af4c03e8e72ec35dd605088f594576a5bba08
// input: apps/web/app/(main)/admin/point/rules/page.tsx 37a63b6ff119e59b18dae45d4d1bccbaa51d78ea921de235240a0821fbe391c6
// input: apps/web/app/(main)/admin/points-mall/page.tsx 12520cebd828582c76a003764e9da0120c262f9566cc4d9aaf760b0808797833
// input: apps/web/app/(main)/admin/post/page.tsx f14e54d11fef847edb3bd1272ac297a65f12f2bedab05176bc213896dc0d97d5
// input: apps/web/app/(main)/admin/private-letters/page.tsx 065114db5e10e759133c801513208bd3ad906612addcbf1e8edc444da71e94ac
// input: apps/web/app/(main)/admin/promotion-rule/page.tsx 6980c5e44fd7059ac2ab2f15f19ca0660a035ae2fb8a74a89995dca856045a85
// input: apps/web/app/(main)/admin/providers-health/page.tsx 36548b96456286bb6fb6b0bedd75976ae083bdd8629eb10ec12b50562a0fd158
// input: apps/web/app/(main)/admin/refund/[id]/page.tsx 0cb265cf2917bdf5ffcf0ef2ce1a49b6bef705a49958a57159cb48356ded129d
// input: apps/web/app/(main)/admin/refund/page.tsx caefa9d40fef345e1599d7c40f272b91faea2abca132ee91030548ed985e2a00
// input: apps/web/app/(main)/admin/relay-param-ops/page.tsx 9ea86345d4c17ddb191ca8d96ca84c2051dea0f22ff7935a3f4f298c01deed76
// input: apps/web/app/(main)/admin/relay/account-pool/page.tsx 73c5d72607441106c06f038933bf298747eccf73df86253c78d046fae67eb2bf
// input: apps/web/app/(main)/admin/relay/agent-cli/page.tsx f9c0fb9c9ab90ed58b2b046f36ce8d456fbf298a47d0e5ca0987c03838f61b3a
// input: apps/web/app/(main)/admin/relay/agent-library/page.tsx 5455d5c734d8d1ffa68563588703db7d19684bb57e597a4bd66d154e47cc2bc1
// input: apps/web/app/(main)/admin/relay/alert-rules/page.tsx ecdb0da6326d577dd2308596b19c6624e4b254882d76b4904e802057d8b35c45
// input: apps/web/app/(main)/admin/relay/artifacts/page.tsx 46644a04fb0c358c0d6477735672aa0faf03131ce05c30adb096a333cef9c1eb
// input: apps/web/app/(main)/admin/relay/auth-sessions/page.tsx 9cdfa569609f8d63045b0837dd3a5a9000a80b857d059816b2967f4647565398
// input: apps/web/app/(main)/admin/relay/capacity/page.tsx b6bd41498aa6a09e09f1f17f0c0cfe374e51d765247f26e5fce1fbaed08d08cb
// input: apps/web/app/(main)/admin/relay/channels/page.tsx 397c36e5de80d32bcd0d60fe686b33aaf18c5339f16ff6ab06c66ec17ee1e270
// input: apps/web/app/(main)/admin/relay/data-management/page.tsx 6ac855922b4bdc5c21958ff0c9f92e13736551cd4cf6a6ef14f2751bdfff0886
// input: apps/web/app/(main)/admin/relay/discovery/page.tsx 5fd4f235eab61b06bdd40ab5c641d870448b7af20acfcf5db18598a7363099be
// input: apps/web/app/(main)/admin/relay/enterprise/page.tsx 8766465c83128e6b465a5ed0c9fa850dbaacf684d87d03539bedf283a9b4bc21
// input: apps/web/app/(main)/admin/relay/error-rules/page.tsx 43aa9ba9bbe49541489e9a4b3b013f8951027ff9bddd108af04e63d271fec210
// input: apps/web/app/(main)/admin/relay/insights/page.tsx 5b575e2f58cca7f63250235d0862468e739e787e356dcceff6edd17bc9ebdc68
// input: apps/web/app/(main)/admin/relay/key-pool/page.tsx ffff32d0c286aa583c943ca6be01e5f7ededa1485e9b3d613dacbd39cf09c6d6
// input: apps/web/app/(main)/admin/relay/key-scheduling/page.tsx 2921b05134cab018909d1fa8245506126975ffaeb2b1b331908bec2c89fc2427
// input: apps/web/app/(main)/admin/relay/logs/page.tsx aa12d47478f7ebcad5dda396f7ba610da9bd1d44d7da8c034f5b94b6f75dbce1
// input: apps/web/app/(main)/admin/relay/models/page.tsx ff04b2a0b0ebaf5c99a5e76397c7670731395349e1fff03f34ab255be779ce1d
// input: apps/web/app/(main)/admin/relay/overview/page.tsx 41c66a648905b952e2e9edb6a52416bf6a2cc58b55b206d5015e844b4b9bef4f
// input: apps/web/app/(main)/admin/relay/page.tsx 2736560ad5a951fadc808bb7554a5d13aa93cc329fdb20284b3040739474aa12
// input: apps/web/app/(main)/admin/relay/peak-pricing/page.tsx 288ecbd66510abe3f800a63ce566dfb558c02bf066288b536bce8c12f25bfa6d
// input: apps/web/app/(main)/admin/relay/plugins/auth/page.tsx 6b0bc65d2e99e04baa7192011c4a799f7658722d479a8c2eba266e0870e6c505
// input: apps/web/app/(main)/admin/relay/plugins/market/page.tsx 2a3f2f018780f373870ebe78f28d454794b3d750ecc5b1ba9b8943b08814e356
// input: apps/web/app/(main)/admin/relay/plugins/page.tsx a5f2bec3bf7022a38122a1e78b851f4906421ec95412de28bec9441870edd787
// input: apps/web/app/(main)/admin/relay/plugins/runtime/page.tsx 0098c142f322fc045f39411857e663a5e8ed34ad35078203b33485413cb7a98e
// input: apps/web/app/(main)/admin/relay/plugins/search/page.tsx b68bef7739c7727e5716b90312598255e1116cc1142f013e44c60312ac93b375
// input: apps/web/app/(main)/admin/relay/privacy/page.tsx 9e23480f2a04b2b3f559b79482ce89a4e02c0368a520850c67620da2de92da0c
// input: apps/web/app/(main)/admin/relay/prompt-audit/page.tsx d3793f6f35d911d419ade9401597fa77469f8a666bda72f3d215bdd7cfacfab6
// input: apps/web/app/(main)/admin/relay/routing-groups/page.tsx 018bbed93c06ce293676dea0b57dc08be11bf3c240b95504ee7a7f8dd93348e0
// input: apps/web/app/(main)/admin/relay/tasks/page.tsx 11b83c85516ff02393a3e4f166dc6f8a9af612d6c8af97d9e5f3697e965bfc06
// input: apps/web/app/(main)/admin/relay/user-attributes/page.tsx d98f756dff95d88e1728c338dd410f3fa84103d71ced775d126bbc85b1c7f911
// input: apps/web/app/(main)/admin/remote-power-audit/page.tsx 31190765abd2b3359b8f90aeb86cbbcf8d81956aaabe61abf7678daf5acf6ea6
// input: apps/web/app/(main)/admin/resources/categories/page.tsx 5af796cf40f01c11940a753a905928e27857f80e742a562ebeba8bea6a6c9f79
// input: apps/web/app/(main)/admin/resources/page.tsx 99fb85475cdaab69ea54091839e80643d4e288142f1c55e41da3646f0511f852
// input: apps/web/app/(main)/admin/resources/product-categories/page.tsx ec36d36d16719491e3574352d8b5da0f3e19a096646f515614df4a1212fe3e01
// input: apps/web/app/(main)/admin/resources/products/page.tsx d138a453de183a43bb9b9d56687a22ea0e87ff392841a709be1c819e175278bb
// input: apps/web/app/(main)/admin/resources/tags/page.tsx e667116cd6559ad7c1052cca09cd8f478807e99020582acd1a2dd7e4f960f218
// input: apps/web/app/(main)/admin/revenue-stat/page.tsx 617edb70ccd542bc0467a9989b62f9404b969f57709503aef48ffe62df04f8af
// input: apps/web/app/(main)/admin/saas/[slug]/backups/page.tsx e394c8a9eb2d1a085d2024a824e0d34a06d1755a16a9c21b031c7e631cbbe126
// input: apps/web/app/(main)/admin/saas/[slug]/page.tsx e394c8a9eb2d1a085d2024a824e0d34a06d1755a16a9c21b031c7e631cbbe126
// input: apps/web/app/(main)/admin/saas/certificates/page.tsx e727c3420e37e6b23ef38ca9a5a55917ca6bdf790f01a75ab22fbd3099c88b6e
// input: apps/web/app/(main)/admin/saas/metrics/page.tsx d649e739102cdde4aa39a56bc0c0fc6dfa05f649529fc5363c3fff5772d5c10a
// input: apps/web/app/(main)/admin/saas/page.tsx d49e8bde0b57675a0663c95fc36139d793937fd0a7d47af030efa59c073ae3d0
// input: apps/web/app/(main)/admin/schedule/logs/page.tsx 0b7d7c4464e154d8944a201285975e23e2c236d95392a1381e6634f65f301ce0
// input: apps/web/app/(main)/admin/schedule/page.tsx 5a5aa7ce879f269aebbb28edcd8b9d753ce76b151316e6f19b9d92ddc1def6d6
// input: apps/web/app/(main)/admin/search-hot-words/page.tsx 4781a35853f2bda61c2991199e8aa4c22f4ed3d1d366f3cb813b55ffee5887a7
// input: apps/web/app/(main)/admin/security/anomalies/page.tsx f2a692a5690ed97357852797a569a5a0d93bf3fdf546373fa48a717f75a7bae8
// input: apps/web/app/(main)/admin/security/ip-reputation/page.tsx 58e7e1e85d8e3a37cf807cc9f79fac172d702ed528d2fcabe0c7b5504eef886d
// input: apps/web/app/(main)/admin/security/threat-dashboard/page.tsx 7e31329782f6dc0cc769abc2ac048350865e91433b3a068a46e0f4c11404bf8f
// input: apps/web/app/(main)/admin/sensitive-word/page.tsx cf7ee44dfb00a1faaac7c2fed929751646dcbf856ee80107428b17d365749e75
// input: apps/web/app/(main)/admin/shop/withdrawals/page.tsx de283ee0bb2316445094e2a88467242c09206510701c30bd4e1caf43f57abb5c
// input: apps/web/app/(main)/admin/signin-rule/page.tsx 470cb2848cc38789e6cf15947a5e3b9a0d8da9f9be3854117c5e7a909ba4c33a
// input: apps/web/app/(main)/admin/site-map/page.tsx ff8c7c4408e4d3ec089e9b6586416a69de926728a4d8291ae103421dffb96a98
// input: apps/web/app/(main)/admin/sms-receive/page.tsx 9888aec756bdd3a40203ecb882937372655dbe39250333d72da53ce4c85e30e6
// input: apps/web/app/(main)/admin/sms/operations/page.tsx 38c64fa09d1342200e96d23e4fa758fcbe6adf376853c6b351de7c8f2392e845
// input: apps/web/app/(main)/admin/sms/page.tsx 2af0d1b37ff239eddf512c151de95c2e3dafe9880bada7c43401d6d83c67e76a
// input: apps/web/app/(main)/admin/social-insurance/page.tsx acfa302c04551272ff8ee8f585efa1427987b1ee2b60713458d984e420e4cab2
// input: apps/web/app/(main)/admin/statistics/page.tsx 5cb300d1c179508a93d2a3a3fb31fc1892477daf28f6a7b9b38d78dd00eb84fb
// input: apps/web/app/(main)/admin/system/login-logs/page.tsx 64d2ba949912a2ba18f515ce631853eca2e7f1e2b28934aa7227ed2406549676
// input: apps/web/app/(main)/admin/system/operation-logs/page.tsx 343a3f1965d39ea85881af52d9742669c408ab1059568340df3eb6fbb5861ab1
// input: apps/web/app/(main)/admin/tags/page.tsx 1ea8214d8e47c0d4240b145ea778f5caf90f10491685c0e9a1f0d11c155e7717
// input: apps/web/app/(main)/admin/tax-session/page.tsx 2244dc3034c7c864e409d5afeb2c4744e923da40b82c098a4e0ceb859246b72a
// input: apps/web/app/(main)/admin/tax/page.tsx 345561df4608e5965f807c8a52deca4434130278ac5ca8b599f4bad95346c88b
// input: apps/web/app/(main)/admin/theme/assets/page.tsx ba55fca95e4981383245fad9a3f7bd8d61669fa80d778e2f510f55485f8621ac
// input: apps/web/app/(main)/admin/theme/colors/page.tsx 885d3feb17c67bc501ea58152d546ab6b37badc47baad4cb1c607e548f9d87bd
// input: apps/web/app/(main)/admin/theme/create/page.tsx da32318f42d2de9def3fce42bd5d5dd636ba45533addc0e15448da5b08e09794
// input: apps/web/app/(main)/admin/theme/dark-mode/page.tsx bf85117daa2295c8c1a8d98eb0b00bedfb88c7ea5df1cb317e312a1fa5cc5db0
// input: apps/web/app/(main)/admin/theme/edit/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/admin/theme/export/page.tsx 3bc1eb0e1a6db8af0d36d2c58ca711141001c3d2f1785df6bb3312880c65ca30
// input: apps/web/app/(main)/admin/theme/fonts/page.tsx 2e46b173b3e84d546dabdafde9afc3c0d133a8f891039a1d09e131a5b742ea64
// input: apps/web/app/(main)/admin/theme/page.tsx 52260ace99393684ce4c2030bf571024eb6c8f6c33d7dd77f0fe60bb76c8841a
// input: apps/web/app/(main)/admin/theme/presets/page.tsx 396b768ddcf5b38dc568c0151acaaf64964e9d920e5c570b8e1741314fe4c811
// input: apps/web/app/(main)/admin/ticket-reply/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/admin/ticket/page.tsx 7246d2884b1b102a52dce2ab606b275707cfaa108fdec936119b126713c6405a
// input: apps/web/app/(main)/admin/tool/gen/page.tsx fe9ae452af9659dc0538e43ac8fb369fad7fc7c16884acbaf5ae39cc6b87c642
// input: apps/web/app/(main)/admin/topup-config/page.tsx 5dc065496945f24fdfccb4eb80c7a9dc5c807ef36b76851d8cff3ae16c35e935
// input: apps/web/app/(main)/admin/unauthorized/page.tsx 09c9a8ab6ab9c13ae2bd51f104680cf7648bdfafbde4af33a7dcec16ee2e32e6
// input: apps/web/app/(main)/admin/user-margin/page.tsx 47504fde24e6cc9f862954d7c34a65860f08801998528b67d4433539e9abe050
// input: apps/web/app/(main)/admin/user-stat/page.tsx 0deeb353687ae37c69d6a64dbd8b044a70ba0b267149bdb88d8d01782c54c31f
// input: apps/web/app/(main)/admin/users/page.tsx a3a1159ab20c253fe17ac2ddb51802229bfb420b8fbca4dcd81d31d1a00e9e75
// input: apps/web/app/(main)/admin/video-logs/page.tsx 7ca5bce34ea9daaa68dd78bef845bcec635d890bdb3842cfca57c312495987af
// input: apps/web/app/(main)/admin/vip-enterprise-leads/page.tsx c1160c17a9bba339ff2414efa297f914739b280050ee8487e6034e3e7a0442c0
// input: apps/web/app/(main)/admin/vip-funnel/page.tsx 3e96d2dbc7548e919638a8488a7aa67a82730352b016bfdad0f8ab7863cfe983
// input: apps/web/app/(main)/admin/visit-tracking/page.tsx 92b20aa0f94a822baff89f9851eda975a8e85fc25309160b6d686a2a7461a7c5
// input: apps/web/app/(main)/admin/visit-trend/page.tsx 1181cdd61123ff16c5583e645842aa53bad883d6a5b79fc13b87abace253ac3d
// input: apps/web/app/(main)/admin/wechat-hub/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/admin/workflows/page.tsx 08fc72f0ccf6c2ec6c1b85e1f0b0906156bbbe6b37624a8acf130a6f45c6d898
// input: apps/web/app/(main)/agent-plan/page.tsx b9bfb43736fa7955ec0aef8ff68c5bf1122fd3eedbe520f3e5adac1361974473
// input: apps/web/app/(main)/agent-plan/progress/page.tsx f00581d1c22461cb0ddc81f3666b4b2862e7675ad5f71fbf53f3cf326e59ea6f
// input: apps/web/app/(main)/agent-runtime/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/agent-timeline/page.tsx 55c372f402f4809e3f0b08f797ebf5ab7f7cb7c57a452d3dc12d85d3684fcc14
// input: apps/web/app/(main)/agent-workbench/page.tsx 81d9e5ac27caa0dd4bfda670a2e2d866682dc8a6969b619cc38bb25a75174e34
// input: apps/web/app/(main)/agents/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/agents/categories/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/agents/categories/page.tsx 826a97549639d4ffb15685f579d8d1da515efefecf5e14f87b81f4c8f5db0248
// input: apps/web/app/(main)/agents/create/page.tsx e49d132da0c09036cfd4e360686a5fc4728cc97bbd7eef15152770c42a771f5f
// input: apps/web/app/(main)/agents/edit/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/agents/featured/page.tsx 1f353d30d3f6b9f15d584bebc434f43cd3c685029870ecfb88c0c72cdff43952
// input: apps/web/app/(main)/agents/my/page.tsx 123357fdef1b778a64c81c2766eaf3b592a6674d5c3e46a1c61de2cc94792268
// input: apps/web/app/(main)/agents/page.tsx cd9616ac434dc313a8884542ac52663afa5bb2ec6a6e5968ec5caa9f7527f668
// input: apps/web/app/(main)/agents/stats/page.tsx a6d433fc3751684f6b89ba10cb195f5a7d6680361d0ae4748460f2080322a9a6
// input: apps/web/app/(main)/agreement/[type]/page.tsx b167330246e0fd2998b8edcb706edce7a077fe2ad3c3f343554bc7921ddc8472
// input: apps/web/app/(main)/ai-career/page.tsx ac3713caba2fdb4bf2755a81b53a17341721554067190f5ce04637b5e773fedb
// input: apps/web/app/(main)/ai-generation/page.tsx df2762339285f36369239c3830e3325890ed53a1089c47bbd65aaac11ad27002
// input: apps/web/app/(main)/ai-generation/video-tasks/page.tsx 1c69677a74b4946bb69af19e7303df0eaa02ddc3d7bdaa046405b4fcc68b4be4
// input: apps/web/app/(main)/ai-skills/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/ai-skills/page.tsx e555e67eebda0e8e015989867df1e4da462aedcbec47e9798b165c5a5a9ba1bd
// input: apps/web/app/(main)/all/page.tsx b9856d90f2e529da243298812117aaf711a5502b31c3cb2e1a40434e867604bb
// input: apps/web/app/(main)/app-permissions/page.tsx 2c545a93b76c0a231440ba9d43ac6df057141d2d5a65d84d24fda2960df77915
// input: apps/web/app/(main)/app-square/authors/[userId]/page.tsx 72b0194f337be5c3c41fa5b40737bcb37273ab190a1deaec154bda3cd81d52e0
// input: apps/web/app/(main)/app-square/page.tsx 5bdc4d4abb15b23b4583a95c796df67f2a17bb49470501cdb0bdfb24361b9aff
// input: apps/web/app/(main)/apps/[appId]/[[...pagePath]]/page.tsx 51e6441077a94791443a15ce0ee99a55d93473eb09ba98b3863723e63709cc68
// input: apps/web/app/(main)/apps/[appId]/data/[collectionKey]/page.tsx 8da8c36e7c203f3f26b22c62ebaa55a0655cc13a84171a63400ded466c3ffc08
// input: apps/web/app/(main)/apps/[appId]/settings/page.tsx 2ea874370d8dfd3dd39488b7c12498176184a924d660e39ff6c2fa8aeb3a18d8
// input: apps/web/app/(main)/apps/page.tsx c0d87df9773b722e6bc6616cd418f79d79b28f50dd66d59d9caad0d67de6f8e7
// input: apps/web/app/(main)/artifacts/page.tsx 5a90b834ce3025a35bec06db5f17470d0f137a464186be67b3563e2911af1ff2
// input: apps/web/app/(main)/assets/bank-cards/page.tsx d1d8442034771c492402eb5eba1fcb97164fd5d2587bb65a53aac38e7bafd437
// input: apps/web/app/(main)/assets/page.tsx 4e5544ba65df8c90cc33537e96d7cc8f70af0d66d1edef5b0d2ddb70f4ffb62f
// input: apps/web/app/(main)/assets/recharge/fail/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/assets/recharge/success/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/automations/page.tsx 7d4bc11a6cba6cf531ed9c0873bf18bd86898896902ec68b577d3a8f3868a277
// input: apps/web/app/(main)/available-channels/page.tsx d0f2f3006c18ddbf8bf97b97786b224e4c3135e7f33d9642a33df88d92c92eae
// input: apps/web/app/(main)/business-card/edit/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/business-card/page.tsx b8e2cba98a793c68b49868ca0b95e1a6ff7b9da4278deac5944fca7646044fbb
// input: apps/web/app/(main)/business-card/share/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/business-license/page.tsx 07762a31c5107aee9e1c2719431f4c1891fa97fdaca9c1bf09d83e9bc485cae4
// input: apps/web/app/(main)/capability-apps/[id]/page.tsx a9b16b439a0d9227f3391b8c7929f6be4118d06f25a8930be5afaf8b58e5d841
// input: apps/web/app/(main)/capability-market/page.tsx 9e72a46e17130d69a5d772c8a7b7d4f3e38888208ab2c0b0ece1fcbec1f5928c
// input: apps/web/app/(main)/carte/page.tsx b82d51d7bca231ad6a59419dc7de4bb102281bb944fe0b4b33f80e28039c5594
// input: apps/web/app/(main)/certificate/[id]/page.tsx 9c30117531e359a5276310ecaf444f92e020a9a262a1c6998eb50dc4e59b565a
// input: apps/web/app/(main)/certificate/download/page.tsx bb486b774d6ecffc546f6483c140b94509898a2ec2bdeab123d2fba1e7313986
// input: apps/web/app/(main)/certificate/verify/page.tsx 3a76a90b9ea291c222719062f2de98362560918faa89652307bdfd6c153a67be
// input: apps/web/app/(main)/channel-status/page.tsx cd96a600eeba925827c9f73793fb4458e3585216ee01365efaf23e47378b5319
// input: apps/web/app/(main)/chat/history/page.tsx bc6deba9c7b48018a342f90ae29f476da60f45d1095f7af8310df6585bafdea4
// input: apps/web/app/(main)/chat/page.tsx d22b295d00530bdcc6edfed0dc0b04d737c8df27cf1642f87e14bee0feb33b2d
// input: apps/web/app/(main)/chat/settings/page.tsx edd4d7f40a273794faca3053a45baf2b0f40c5081831251b4554d9c8473e9cd4
// input: apps/web/app/(main)/chat/share/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/chat/templates/page.tsx 6f447923b2a5b8575b67692c7c6a60eab6df91f2d67f7678c36f8c757a2c6b52
// input: apps/web/app/(main)/chat/workbench/page.tsx cde42d778e584c4810ea18c2d8e5d3f138ba1f231265dc05a6fecfbc8a416b12
// input: apps/web/app/(main)/checkin/page.tsx af0011f4278ba87204360f422705edb1842480a164aeec520c9a9a1e83738653
// input: apps/web/app/(main)/cloud-run/page.tsx e6f22a953aae6ac6ad39b9df8b7d24e1d631936757e87e9e2c63808212c108cd
// input: apps/web/app/(main)/comments/page.tsx 21a3627ab67d18b2c9929857dd2e4b1ce07824a43a041d200640083a3d60ad02
// input: apps/web/app/(main)/commission/plan/page.tsx 0756f13a832f91dc9d9676a7530957f404ae6aa33c1af2019966456dcf6a793d
// input: apps/web/app/(main)/community/asks/[id]/page.tsx ae07c2530e2b3163778de9d7e0f3acad325e6ec63566770eb3484091995884f8
// input: apps/web/app/(main)/community/asks/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/community/asks/edit/page.tsx bc42779dd3a3442e1af7a01aae0f7217e69663a48ba16bb5c7cd6816ea167b22
// input: apps/web/app/(main)/community/asks/page.tsx 4c035f2a79a09d9510d546f71b89101c054b401bd28240e2f04d3e4fba33a31d
// input: apps/web/app/(main)/community/circles/[id]/page.tsx 59f3a0273b768a8634bacebdf996eefb58187421ca276bab19aa71cda4aca08c
// input: apps/web/app/(main)/community/circles/create/page.tsx 8d7c2fe1f00ba390a840d7bbc242e5d2527aef7d8777da7baa649bc3ec4a6f9d
// input: apps/web/app/(main)/community/circles/page.tsx 17c417d3bec7e8845df09fc48ab9028f186f81b30799be443f07adc8722256b7
// input: apps/web/app/(main)/community/circles/post/page.tsx 2490cddbeb8d3e72e3d15f2bff6f734c70e4aae3da9e384a008850a8f469ac7e
// input: apps/web/app/(main)/community/circles/posts/[id]/page.tsx 99b7b73d7f8b84763132ecc12d3e78e73a1e95b1d48992e439511a13ebcb0556
// input: apps/web/app/(main)/community/page.tsx be91feb8f8cdd4709fbeae97d410cb6ebff8e59c5c159aa892848edf422d4bbf
// input: apps/web/app/(main)/community/plaza/[id]/page.tsx 3888f3bb7e35eeaf6e0a2e41d1789f79c7bf65e0da5c14cb437fc058e6b14e01
// input: apps/web/app/(main)/community/plaza/new/page.tsx 2373d4f8ea192c9759364d0fd331d62452528d283eaa8688329808c8da1f7f13
// input: apps/web/app/(main)/community/plaza/page.tsx 36b5148749d8410ba9e8b4ddd79e7929e6863b04f152ce65572957857ad8d960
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
// input: apps/web/app/(main)/compare/page.tsx a34308527732de69c755ae3c1de433d5d73b7a31f71917572ea065b037fbb5d2
// input: apps/web/app/(main)/computer-use/page.tsx b5750288a79ff0d6151dfab4503bb6f6bf019bd9fcc8f16087e652a79e4ec4ed
// input: apps/web/app/(main)/connectors/page.tsx 7a00225dcc3816d56a5ccaefbcae787ddf9463bf52f7940add39f0f7b8da6cc5
// input: apps/web/app/(main)/contact/page.tsx a1244ad845dc6efc120ddf139abe78f25c3a8609f44c1f46852c9b4e773200ad
// input: apps/web/app/(main)/context/compression/page.tsx 66f1584f822bafb0b8eb583eb5150ec0bc6ea42b5c2806d536995f0246509e91
// input: apps/web/app/(main)/context/mentions/page.tsx 86e69bbeb5eb57fc45a14ef20f332a1d74b69347614c24a9f1adae0ca1753cdd
// input: apps/web/app/(main)/context/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/context/visualization/page.tsx 5573e7c9a03dd0095dfe26b15b6f8ad21dd2bcdd1c2a0aaba28aff6a86040205
// input: apps/web/app/(main)/dashboard/page.tsx 3058be4970cb296590e7810004be78f97618feb59d83fc268fe21d134c956b59
// input: apps/web/app/(main)/deep-research/page.tsx d858ee12baf464602c24e6f7542137a3283c7795ebf23ba857b52289763a7d34
// input: apps/web/app/(main)/design/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/developer/api-docs/page.tsx 9b2d893278456aaf76984e0a513f9a18e9941cf5efdcf3eba4405bcfde58cbe9
// input: apps/web/app/(main)/developer/billing/page.tsx cf2162f2bbc6d4042e86011df8f066ef58550688655f1669888e99484d2d0780
// input: apps/web/app/(main)/developer/capabilities/page.tsx 496de375ad694d98ddda2a6134d1ac8665e9f4237784704d0175b4db8a1a3883
// input: apps/web/app/(main)/developer/conversations/page.tsx 07e84ed593ca0c5b3b38732e971d574ac1ebb3c34206444aea1d8a96c59f01da
// input: apps/web/app/(main)/developer/enterprise/page.tsx 1e55b0296ea9f1adb8947a695c94675c02498f09db6b862d57b749d90c9b7282
// input: apps/web/app/(main)/developer/error-codes/page.tsx 7d4de61f2581cc4a0cb98c313a78a13b96cfdc405dfbb6e05f9ac7c08f2e372a
// input: apps/web/app/(main)/developer/ide/page.tsx 42c29f8d9fd8d46fec00270e1d6fbc4a7b7d6343c38b32df070b640bcb9fbe1a
// input: apps/web/app/(main)/developer/limits/page.tsx c6b62d954e9e01807eae4c7d01a6a8dbce2ba06802112f0b74350d5ee4fd7543
// input: apps/web/app/(main)/developer/logs/page.tsx 01ba428850182360327db036d30bc4e8e8169783fe62fb2cfd489e7f22ad92a1
// input: apps/web/app/(main)/developer/notifications/page.tsx a370e2d23016d403d40f9a6a955e147026b776acbf342cf05c8ac1f2c3d9039b
// input: apps/web/app/(main)/developer/page.tsx 19c88e0ce3309058515b1e7efd32fe115826f2ad4b3c4824f5203a5494bf7df9
// input: apps/web/app/(main)/developer/relay/benefits/page.tsx a3b7c42968f2ebe785889fa88c4f1e28a03b2dfcfee41315739870a95ae47222
// input: apps/web/app/(main)/developer/relay/keys/page.tsx 8e80b627cbc52416e0840cc7174fe1ff32954b7e062d8d4de8f5f531a4c9a4db
// input: apps/web/app/(main)/developer/relay/page.tsx cdeb2e8f8b1f133005a671b194a2bdacdf2d99981174e50096e60c0f51c48f09
// input: apps/web/app/(main)/developer/relay/usage/page.tsx a3feba28b60c1e5f80ea4b6e58d752bb74a47eb06046967e10caee50d38b00dd
// input: apps/web/app/(main)/developer/sandbox/page.tsx ecb806c9f75d299b3c9c6ae412a8a9d412a7f447c95b4a8d56a90154a7b48492
// input: apps/web/app/(main)/developer/settings/page.tsx d8739875f3d3c125fd891b56a5b47b4194ab4e5db1913024d499766a25350f51
// input: apps/web/app/(main)/developer/team/page.tsx cf27ee32c72c777b33797e8b226d54bdd65a7ddf7921a4d26b48f784153cf80f
// input: apps/web/app/(main)/developer/versions/page.tsx 17625ff7bcccc6fec9a84fd649dff2e144c2dcf96a70d1fb0399c841571c9a83
// input: apps/web/app/(main)/developer/webhooks/page.tsx b888322f91d9375a7ce688ae9430d401c1196667530db51732a0ba31f528fa94
// input: apps/web/app/(main)/developers/page.tsx 910d713d01c9003a601923727cbb3524fe7f344276d7b4f61615d4f921873cca
// input: apps/web/app/(main)/distribution/commission/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/distribution/company/page.tsx 04cae609e36a681d6961d23653d6ec4f37495b72115c00ad9d3183c498575c44
// input: apps/web/app/(main)/distribution/orders/page.tsx b2ea906ea318de21dd0a3dc0e85c74bdf581234336f486a1167a18cc22fd4963
// input: apps/web/app/(main)/distribution/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/distribution/referrer/page.tsx 0347794fb745edf6b216e5afdb3ae5d29e23e398b4a01f3d00fc66d579a0cf09
// input: apps/web/app/(main)/distribution/team/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/distribution/team/page.tsx b6339ee9a382b13b36acd7b03e829fc29e8b058fc0a13e14bad06e7078cbebc8
// input: apps/web/app/(main)/docs/[slug]/page.tsx d9e39fe33ef0fb967b1a6d248330be44f86ef1f4383ea8eeff3e6596d4f58284
// input: apps/web/app/(main)/docs/agent/page.tsx 04388ec4588b5623febdad11d88d57d9b5880cf7046123abe889bd0f3fc4700b
// input: apps/web/app/(main)/docs/api/page.tsx 27786f0495bf16fa72330eea275ccea2d0035edebc0bbe58713bb8e4158a6416
// input: apps/web/app/(main)/docs/manual/account/page.tsx 93f96cc136663315dc0df2910c51fceb6c91865f6b9e68a6a51cfcc7370e6694
// input: apps/web/app/(main)/docs/manual/agent/page.tsx f0a5ff8918338f200c969c4a2cd86c879d77f57110233cc420b59364c792c2dc
// input: apps/web/app/(main)/docs/manual/ai-chat/page.tsx 43eb360bce1484c8430e9424992da93c589e3a07fdbad520497d42babcb6f618
// input: apps/web/app/(main)/docs/manual/billing/page.tsx 21a482a5df96add9557718cfbce5385a898a247b7faa49c26d8352b8357c5c92
// input: apps/web/app/(main)/docs/manual/developer-access/page.tsx 2d56036f94aff810ab5265f2b481d23daf119f4a27300e6c6c6c49716a602eef
// input: apps/web/app/(main)/docs/manual/faq/page.tsx ed679c61e3f01aed385094d3f648a8aa8f327e4bfe0df24200d61bc780fbee6e
// input: apps/web/app/(main)/docs/manual/getting-started/page.tsx e09e843f582842c5fd9dad048b3c76c97f39a94fbae4aa5d51e4520a98304e7a
// input: apps/web/app/(main)/docs/manual/knowledge-base/page.tsx c1c486035bcf3cfbd69caee6194c1c1138161a39f6f2dd344474df33118c3411
// input: apps/web/app/(main)/docs/manual/page.tsx b83ecdaf09e68312c8b75df5b7997de2c7f4b6ad02d83c17b84b3b2bb4b1e0f6
// input: apps/web/app/(main)/docs/mcp/page.tsx d582eb2bab5e388440cf0c5696a3e25bb52328f32520e10682635101e20e7ea2
// input: apps/web/app/(main)/docs/models/page.tsx 9df84acd13e26f476f2225518e311d72e057037a472468d94aa82bec700b43cf
// input: apps/web/app/(main)/docs/page.tsx aa05e001fe84ad83d9269030e07b776b83ff9eeee0e332e4ac43deea82a14fd6
// input: apps/web/app/(main)/docs/quickstart/page.tsx 410b1c0280913929ebc116a9e8f3358b1999df3e63026b1215ae238da72db77e
// input: apps/web/app/(main)/docs/rag/page.tsx bfdd1dd6e04f99d2a25f01b461af787217691e1086af095afdb361fd8ad21503
// input: apps/web/app/(main)/docs/self-host/page.tsx da0b8761881bf2dade3a5a582bba82d969f96eab28f4a9681f6c476c3f853d76
// input: apps/web/app/(main)/docs/team/page.tsx 96e270c1164df6d5bd0aced3536f2051f3af9dcd33344baabbb1ce26ab098d52
// input: apps/web/app/(main)/docs/workflow/page.tsx 5319a2f3fae6ccbfd259eec853d0b09184b55c7f8918211904cd7a2cff3e14bc
// input: apps/web/app/(main)/download/[platform]/page.tsx b1d6b8f9c4978093cf439a739467168935c9687d253330cbb3909b023fdca19c
// input: apps/web/app/(main)/drama/page.tsx 33727a0e677b866725f0a5f58ed4b33ca617a0d86beae4043071f8e4818a2422
// input: apps/web/app/(main)/earnings/page.tsx b0b4515d802cc37d8969c8518246b14ccad20e453e7518978921c12d136da12d
// input: apps/web/app/(main)/edu-ai/aigc-tools/page.tsx 9180f60c1abb588d16589136b6a7d2a245ddbef138bb6295070024399ecd17c7
// input: apps/web/app/(main)/edu-ai/certification/page.tsx dc382e37e0d12cd3b018219c3137747dc39136f292c7b26fbfa7096a62d3caf8
// input: apps/web/app/(main)/edu-ai/courses/page.tsx 1e925cba6e6b67cdef91b2162178682e489fafa29c5dc1ec61e6c53f13aa159a
// input: apps/web/app/(main)/edu-ai/map/page.tsx 603f535f93cc45ac0922e500bcb46e347b2f489891d8b88bddb9deb3cc93e8ad
// input: apps/web/app/(main)/edu-ai/marking/page.tsx 2519c457c9d9bc6c6bb1caac19ffbd5633a4d1a9884af040c32b6b3950e419fb
// input: apps/web/app/(main)/edu-ai/outbound/page.tsx f1e56ad4ff230d78692d60e4a91643668e226979120ae6a82bf201c878fd5f12
// input: apps/web/app/(main)/edu-ai/policy/page.tsx fd4999fcbc544722fca9d6ffc66821bad836af22d2329803159a8e75d0ff09cb
// input: apps/web/app/(main)/edu-ai/tbox/page.tsx b18d5d012bd0c421efd16efb6e02249015b0bae6c6830f8f183526eeee2a1bdb
// input: apps/web/app/(main)/edu-ai/video-compose/page.tsx 95e12f4a6710061a9f12b45d494026accd3091fd778a1fb1f7a6bd98fde0e5cc
// input: apps/web/app/(main)/edu-ai/voice/page.tsx 3f4c11546478196aaee0a98b073213e44e2a3acc9c467fdfd871d8b49d0a7b61
// input: apps/web/app/(main)/edu/attendance/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/courses/[id]/learn/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/edu/edu-management/attendance/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/enrollment/page.tsx 7ccb6570108320478d7769342df4f154e80efbb7475b52c26536e49ac4ba0296
// input: apps/web/app/(main)/edu/edu-management/finance/page.tsx b8c8610208c7c3d87c1147ee0eeafaa67e23579b928c22f5ce699c88586c87de
// input: apps/web/app/(main)/edu/edu-management/grades/page.tsx 61105889a152f9face06910aeb61dbbf8c75273b805d0be0d8b2284860509d7b
// input: apps/web/app/(main)/edu/edu-management/grades/trend/[studentId]/page.tsx c3ee9b429ddb39705c8758d8fa9055f544d881ffb04ceb18cb7e6ccc6389f227
// input: apps/web/app/(main)/edu/edu-management/history/page.tsx 0615ad92f5fa626e7adc275e8cf18e2df4e17609f5158fd1967a3b91a656b29b
// input: apps/web/app/(main)/edu/edu-management/homework/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/meal/page.tsx 6875d1cc2c2d9d3331ac1fba76bc2eef56905d08f1cfcce17438ebc8527d122c
// input: apps/web/app/(main)/edu/edu-management/procurement/page.tsx 41e741db565702650780fbfbba34ee1b4e22e5fbe5cb12ad2971bb62137df4df
// input: apps/web/app/(main)/edu/edu-management/schedule/page.tsx d5fc231729e9926dc5ed73e14d8f12857a7cf737a492eeb43b8f0c9045be693d
// input: apps/web/app/(main)/edu/edu-management/scheduling/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/edu/edu-management/study-plan/page.tsx a694a3bcf917afe21dab9bf015fcc45374464695a31d9812080d144a00503899
// input: apps/web/app/(main)/edu/page.tsx 1fe2a46a5f72d47f9489cf509a365affe7dcab120388a11dea37935829b0d699
// input: apps/web/app/(main)/edu/parent/bind/page.tsx 1ad132228102b1f98c181c944327408fe0cf4cd84eb8ccef912cc2ca41f0a17f
// input: apps/web/app/(main)/edu/parent/page.tsx e52098f040957f4d564dec8df3f6adc4a1a448f220ab43555b4e33e009be0c9d
// input: apps/web/app/(main)/edu/progress/page.tsx d4bb870fe18e4010fa26acb0cb5bd551ae598be2ee2de1365476910750c99ff0
// input: apps/web/app/(main)/edu/qa/page.tsx 300e8cc27b3734a6dfcbb29c7b94bdb4d6457bf25014d8c6f26ee29d93114ddd
// input: apps/web/app/(main)/edu/schedule/page.tsx fec0e929a9d060104b9cb2f6ed17150333206ff9e2cd6b7525513b8b7ae6e4c5
// input: apps/web/app/(main)/edu/shop/page.tsx d90cc225c54aa4108fc12ff4fce2fc1546742398881e5611c352fb4ceb5fd26f
// input: apps/web/app/(main)/en/use-cases/ai-design/page.tsx 479c219ac9a94a8f019faea5c33f60ffc965c31e140a50c41cfeb8a1e16b36c3
// input: apps/web/app/(main)/en/use-cases/ai-edu/page.tsx f79bb9aa50d4349caf303f9db522d2f8178ee08a723cbccdf33c7c9e32dfca08
// input: apps/web/app/(main)/en/use-cases/ai-marketing/page.tsx 3926176053beda3e88d658827f53be56834cc91d2d60fede26a840e4f5e78675
// input: apps/web/app/(main)/en/use-cases/ai-research/page.tsx 6edee2b606a5aa827641450947bff8add8ec6a600fc1637ad5a4e6285b0ec210
// input: apps/web/app/(main)/en/use-cases/ai-translation/page.tsx b0cd0bc42dd25f2f61405522ad1ba19c60362ecf67ae7ac30e3624e15e220c6c
// input: apps/web/app/(main)/enterprise/inquiry/page.tsx ef93e43aaa2f0690b23ff61610ffad21a45dd78e364fdc609f51c67c15f91dfd
// input: apps/web/app/(main)/enterprise/page.tsx 762e591ed44e934af31884795da51764bdc56f32ede16ecdeecda1d3a654bcaa
// input: apps/web/app/(main)/exam/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/exam/[id]/result/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/exam/page.tsx b3ab6538f5f965c0988005591985effaf5d848c35df23b3262a385c8962019d3
// input: apps/web/app/(main)/exam/wrong-questions/page.tsx 5505ca9bad90a42d15f9d95d253491656910c30a0c6ea5666b0ed69bb6f1f023
// input: apps/web/app/(main)/faq/page.tsx 5fad33a4eafa13bd5caac018bc72a6de2646d0f3f38af25702c132b038f42d5e
// input: apps/web/app/(main)/favorites/page.tsx 082236c49f6c8c2237bcca68be8761dab4a72429f9121376aa6efefdf5b0b16c
// input: apps/web/app/(main)/feature-center/agents/page.tsx 2bc49de15b41a0f4dbcf64aa0a7985df1fdd261b17481486a1053fa928c93fa0
// input: apps/web/app/(main)/feature-center/apis/page.tsx 24981d0c39572a31a930fea01a8efa5d256affc290e175c7e8de37b7bb83f207
// input: apps/web/app/(main)/feature-center/documents/page.tsx 4d11ac1de3f6a1677005017f5d815a30d0d2ba8206fc6c6dbfc182d0c63d2c5a
// input: apps/web/app/(main)/feature-center/page.tsx be1386aea5850c297b7e0602e5cba26452a1011558d1e23654d5f62c2e48f337
// input: apps/web/app/(main)/feature-center/sdks/page.tsx 80a7e31acf24e438d7b2e647e9a0cec96e46cafc47b48e894e95d403cec87f43
// input: apps/web/app/(main)/feedback/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/feedback/page.tsx 7b01148635a4bc88ad36d4f05fad41382c0c110d949e03e1fd8b0aba27c561f0
// input: apps/web/app/(main)/figma-import/page.tsx 44012afe1eaf93713514d4de08055115a2ed812929d6fb9a4d3e23c58c661f46
// input: apps/web/app/(main)/finance-accounting/page.tsx db9127bb92a3794f0d3a913aa9f3b26b402f459891ca44e84f90bfe968f88559
// input: apps/web/app/(main)/finance-ai/page.tsx 256f887fdc4184f3c05d368ce0eb9a539fc0c330bf67f375fad0b96fd259c011
// input: apps/web/app/(main)/following/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/forge/page.tsx ecaf6c2ea5c6b965a3a9bfb7e3f3b4d447941c3cb0259a9d714b423209d05a9b
// input: apps/web/app/(main)/free-ai/page.tsx de2907f2cfaad64da303f1ecca412a2f86dfd7a5674192004a0c26490cc13ffa
// input: apps/web/app/(main)/fund-data/page.tsx 0348af8cc73012005e9c25343a86017f078c30bb144a3473556329f3fb6952eb
// input: apps/web/app/(main)/groups/page.tsx d3bbac4bb18e393a232670c8499ef6961be2cfdbf91aa99df769d27984b544ef
// input: apps/web/app/(main)/help/[slug]/page.tsx d5edce4d9fea817d0ef01c52d6cabc276d819f463e3d377e7b52aa60f3301da8
// input: apps/web/app/(main)/help/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/hooks/page.tsx 7dec5e5a942f0f578e872e65a0221ad9c22343abc54e64744c2fcba47168961e
// input: apps/web/app/(main)/hospital/page.tsx 7a74aa8ecf69bc4478e36849958edb3657256210459b0e450be0aa759f7993dd
// input: apps/web/app/(main)/hr/my-attendance/page.tsx 7bb60f6b0def3deda5506197c5a6822bcf79e8ad7bcde1f3d808dd41574ee509
// input: apps/web/app/(main)/hr/my-expense/page.tsx 1b61912411a0dbd4f783cca4c8c49987a8a8031f1cabe8eb7be674c5b2e0b3ee
// input: apps/web/app/(main)/hr/my-leave/page.tsx d6d2f22d7d803513405ef7a99d363d860979adc0c41751b66135415cf2a4c359
// input: apps/web/app/(main)/hr/my-payroll/page.tsx b41e204deaf7839a8432d3b6eb1434cc0cc48ee0d869eaa3aae29bcee986baa8
// input: apps/web/app/(main)/hr/my-perf/page.tsx 50b749c4c3ab427d88d9f8fc26662da7dcad2df340c672ad895a92c193ffc5e0
// input: apps/web/app/(main)/hr/my-training/page.tsx 1e178b2ec38c354474d692bd4c8c8e359e528bae67893d5f5db89fd2a1eb6c32
// input: apps/web/app/(main)/hr/page.tsx d072ab3f0dc6f0effb495d239b9bfb4895132c9ac3d47de0a1c49fb47a2162b8
// input: apps/web/app/(main)/image-gen/gallery/page.tsx 85929d0165c26c5f3a4df8aac5f01ec73479aeed041232800e5edc48de05993a
// input: apps/web/app/(main)/image-gen/history/page.tsx 20ef241b7d763dd1cc9812aa9f2e6bb5fe88c5c3150ee2298e4e86f6fdcd1d64
// input: apps/web/app/(main)/image-gen/page.tsx 744d44b41ee564c7ebb5056c360f3870a6d80beeffb7c4657010dd8749420911
// input: apps/web/app/(main)/image-gen/templates/page.tsx dca1432d0407b72cbf597c936b7d3132af8bd1fab2729d0178ae4116704cf4e6
// input: apps/web/app/(main)/invitations/page.tsx 9360db2486b73ea91f9d65281b19fa3faa737eeafa795e96c45006028c247153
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
// input: apps/web/app/(main)/knowledge-cards/page.tsx 9a4a6f8810530575631ebc698729b3e128b46f21a9dea614cfab0037e8e40d24
// input: apps/web/app/(main)/knowledge-graph/page.tsx 261d2f1050b54a63ac72e215a17ddc5c7f0236b5af822c0bf6b130188bd64abf
// input: apps/web/app/(main)/knowledge-rag/[id]/chunks/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/knowledge-rag/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/knowledge-rag/manage/page.tsx 5c263c54b802c6ae43bcf06b20153b2e556d13a6b1d38dc720f24382f460f262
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
// input: apps/web/app/(main)/learn/me/certificates/page.tsx b81ba1a6886951579b5b7ff90eb2d116b4820305e6b1554389a5d6d98cd21abe
// input: apps/web/app/(main)/learn/me/my-articles/page.tsx f7a75fc258a3c28aaf64fbeaf336335054c3839d9e283bad479b0a54f89d14de
// input: apps/web/app/(main)/learn/me/my-asks/page.tsx 97c65d1278c46ea62fe274116422964204143d20ab4739be63254c362f85ab4f
// input: apps/web/app/(main)/learn/me/my-circles/page.tsx c8ebf1ceaff0f0d2009dda75cef9eb394e4872d4037e29ec78008f2a12534803
// input: apps/web/app/(main)/learn/me/my-lessons/page.tsx a2a749edb4f8078a9705738d701c584d1f255bbd1ae7ffdb5a681b6acdb9f13e
// input: apps/web/app/(main)/learn/me/my-resources/page.tsx 94c37f2b572a4fb9ca099785e49bc4521e3708b743fa4af528480c43b677d2b8
// input: apps/web/app/(main)/learn/me/notes/page.tsx 5ac809241c1c7ad2d5526170de8ddb2230748ae6c47e9145f10057c4dbc36e76
// input: apps/web/app/(main)/learn/me/offline-records/page.tsx dae214f2cd0ba1cca2f97c66d74aff191050969b07030470e66e51a311d96c59
// input: apps/web/app/(main)/learn/me/page.tsx fc323f71451217d79c1edb030540edf19059a1b4ae3cf85e9bc6a8a7c41094ec
// input: apps/web/app/(main)/learn/me/papers/page.tsx 72112f37e9f9b3424f5835124ce31b47fc30bd812d397d588c6abd5d4b89d92f
// input: apps/web/app/(main)/learn/page.tsx 03683ff65e21e5d272ed13e32ddcf89cd58da4d2d4d7e342a3b802f564460ed8
// input: apps/web/app/(main)/learn/payment/confirm/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/learn/review/page.tsx 804667a8ff7453b6637a5f9b9879954762f5ea45c4ca7d7d11b6970b8dd240e0
// input: apps/web/app/(main)/learn/topic/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/learn/topic/page.tsx 5708c23604a99854e65b96ef5616c64d548eb053f1de7e7d514964f096033091
// input: apps/web/app/(main)/lecturers/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/lecturers/page.tsx e6f596889ea8815c79f0f092a17c4203d594a6a9d32ce2f95c0ae3df3304ec13
// input: apps/web/app/(main)/legal/service-specific-terms/page.tsx 32c70ee8c0eb93916118c1cb67050a766c32f0ae86b703afb2ebaf2a5c51e187
// input: apps/web/app/(main)/legal/supported-regions/page.tsx 69e4af9dda1fb56fa42e007caac458a15fd3d5390560f332b12377cb4769303d
// input: apps/web/app/(main)/legal/terms/page.tsx b4536b1cdb949410cdbb8601c615bb979693f50b7c6eb60b275001dadc35cc3a
// input: apps/web/app/(main)/legal/usage-policy/page.tsx 5ee054547344e87d802681d3e6703ae483712e0bc179e734d7383e66aa13f6b4
// input: apps/web/app/(main)/letters/page.tsx 3d0401a860a7c8e0f4c999ad6d8557122e6373bb9cf2f2d6371b976428982b1b
// input: apps/web/app/(main)/live/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/live/[id]/play/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/live/host/page.tsx f8b96c00274cd318ed2431c86e9289adb6f42134d7bb0dd367d25a83e2378b52
// input: apps/web/app/(main)/live/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/master/approvals/page.tsx 810df4f9fb0cf98f9407188ecaa3b9f899aec8c6001dcc0da317a42b6d13c6b3
// input: apps/web/app/(main)/master/page.tsx 009d6b22f7736a1f7c204e71e3a05cc44f7c3258d321014100bfb26587016613
// input: apps/web/app/(main)/mcp-projects/page.tsx 4452f14ab9b442f2061f63d19e3a44ae3753fd48d97464a27268c125ad914130
// input: apps/web/app/(main)/mcp-store/page.tsx a9ef11efcf47ec94485b2a63819f8926d97504565de51988b43faba068b3652e
// input: apps/web/app/(main)/media-tasks/page.tsx 69392f2ce7bfdc9309d6d65987d62dc2f56380f137a4a34abd93a31d23554f75
// input: apps/web/app/(main)/member/addresses/page.tsx e9c4d63e712d5ded29abaffa626d336eb2d27604510ac7eda1f108274d6a58bc
// input: apps/web/app/(main)/member/coupons/page.tsx 169cfa60fcba286c60f5b1b749283807a6ca1c1b3fb16df42c05290af37ca888
// input: apps/web/app/(main)/member/exam/record/page.tsx b6f412878e3d922bec4f509b30808551342ce475266be3d55a0da3f0aaed9462
// input: apps/web/app/(main)/member/exam/sign-up/page.tsx fedea2ba48d5e4fd37598b124b75c7418b8b6f6b627f75d4b6de6365275323ae
// input: apps/web/app/(main)/member/history/page.tsx c8216ce495f701ab824edb1b2d9a5693a0a35d41161dedf6bb53da14e0a096ab
// input: apps/web/app/(main)/member/page.tsx e575280b6b8c17c1399d10a95e13670d31fda46a226d0840b527ce109827f607
// input: apps/web/app/(main)/memory/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/memory/new/page.tsx 6dad5093855c728f8bf8504d2fb6f95df2826beeaa9bc543446c1f54a2485949
// input: apps/web/app/(main)/memory/page.tsx e148735c40654e490c768446ca070f1dc3974d9929767d594c25ff08dc904909
// input: apps/web/app/(main)/memory/scope/[scope]/page.tsx 45f24d792297b6925101e7a984e03b50505013ccb6531401ff801a5c4d6783f1
// input: apps/web/app/(main)/mobile-dashboard/page.tsx f842ccb24512e07fcec014c94c08af18d0eeb34b699579956b0202688479c55d
// input: apps/web/app/(main)/models/channels/page.tsx 11ba9242bbc3d6f729a9d740170b5322e77c7f9ccc9029327ad1e288fe3939e5
// input: apps/web/app/(main)/models/eval/page.tsx 8e01ca9ffc92046447f4c0d9189b664a6debcd1686622cb004cb1000828b7830
// input: apps/web/app/(main)/models/openclaw/page.tsx 9fadfdd1327dafc2b6b0579b87f4f31bf857d15478e2da80aaf907db9234f334
// input: apps/web/app/(main)/models/page.tsx 10de500379fd5a5f274e3df5adc9fc65afe14f596be21e715444cd0793e2aa7e
// input: apps/web/app/(main)/models/pricing/page.tsx 7bfedb93e3f97f73026fb23da0e4eac53fed9c6d1065c1bf2c70c5adcd7101d4
// input: apps/web/app/(main)/models/prompts/page.tsx b4306c574e8acfeb13b51687f5051ac98c28bb71988cfe58c56910320addaf1c
// input: apps/web/app/(main)/models/trajectory/page.tsx 3f2ad30f16e413adff7f566dfe2edbb086d73b719468729ae240c9461aba7cb4
// input: apps/web/app/(main)/models/usage/page.tsx aa7d9f2151c4cf1eeb1f5f6f6742f95c93987ddc79aa4c2baea3de10f9b9ffbb
// input: apps/web/app/(main)/news/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/ai-news/page.tsx d350ef8f1080abce4754e253fdf297c345dc746f73fd58d6dd5ad841d10fcab9
// input: apps/web/app/(main)/news/ai-world/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/ai-world/create/page.tsx 90e50a0a6b13d951f530e7d898d06d1ea91beebceb52be83921a09b38c90416e
// input: apps/web/app/(main)/news/ai-world/edit/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/ai-world/page.tsx f064094de70fa9811e447527b665c3095e1a0c77ebdc877d7a137cc489f4ce49
// input: apps/web/app/(main)/news/ai-world/share/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/announcements/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/announcements/page.tsx 1ddb776aad7d9cbc49eef2012a24e35c78f67e98697efd184fcfc3e42d828655
// input: apps/web/app/(main)/news/articles/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/news/articles/edit/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/news/articles/hot/page.tsx 31eeb40047ac4044d7d218ae63454ccd8412e686d944f566f0f5ddbcbb84f453
// input: apps/web/app/(main)/news/articles/page.tsx 1890245a22ae5e966224d6d2d88cba56a06d22da251d3399fc85629bf15c0e0e
// input: apps/web/app/(main)/news/blog/[slug]/page.tsx 89ec0ae9b285e3bfe12c46b6a7ec37a3310f5f5296ac84ddd677f4030c2600f2
// input: apps/web/app/(main)/news/blog/page.tsx f098ce54f77496364487e856e243acaa37da2537a31227b59b7845cfe9761b7e
// input: apps/web/app/(main)/news/category/[id]/page.tsx cacc1e84a75e917e8c352f5f023d79d2b2f059f6faa7fc4544eaff2d947151e2
// input: apps/web/app/(main)/news/page.tsx 31637991a1ea12bf8a58294df7d5b8146934a9e683fdd0f2966767f7b08b9d6c
// input: apps/web/app/(main)/newsletter/page.tsx cdba2b84b0d8d5fb0819ab75d90ff7f6483e66c9e333899f77dea5a129224d67
// input: apps/web/app/(main)/notifications/page.tsx 8f130bab854d124e6d363a362e1a4497ef140db675de5e9705a96e5759ce3390
// input: apps/web/app/(main)/oauth/authorize/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/oauth/my-authorized/page.tsx 710ffd28bb36c8a508b9394302737bf7b5923a50081a4db3e2aecf528bf9c2fc
// input: apps/web/app/(main)/oauth/platform/page.tsx 77ac7b896b820fe09ce4e79ebda378d1058e4f03ac900671d70baa501769c4f6
// input: apps/web/app/(main)/onboarding/page.tsx 5c6032a37bf187a10fb2798d75ad58754b35f853d23d0b42e327e97e83657431
// input: apps/web/app/(main)/openclaw/page.tsx 07e8d671e0dfceec7cb125b9c1f81904e9c4a4f293c8fd3cdc800960ab1b2c3a
// input: apps/web/app/(main)/orchestration/page.tsx 28df52b1faa2e90d9b9d15a0ae8ec7c7c51cee9d1bbc5133e9a065d8074c531e
// input: apps/web/app/(main)/orders/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/orders/page.tsx 653930cc94ec3019acd05b0f11c534ead108c08e0fe8b887888af22b4edf3df3
// input: apps/web/app/(main)/p/[artifactId]/page.tsx 62836a65133e3452cee283324142f581482fe147bcb77371ec47d1b2234cb994
// input: apps/web/app/(main)/personas/page.tsx 23e7dc83e62001900aba3be7b702bad4c264cdbb4ac89b70b0bb44c6686fc467
// input: apps/web/app/(main)/plan/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/plan/new/page.tsx 92d2682b4633ed92222e769af44df75a271aba4254d67a0b6abc1bb5e85b5bd2
// input: apps/web/app/(main)/plan/page.tsx e7e5a55e2004d24e346547aca2c6cb643b4a9cf4a3395d8a36e67d5e49211f4a
// input: apps/web/app/(main)/playground/page.tsx 8d6d70f445a38e2e17b780a63a6cc354a3aed719a3222ee744a6c1c92f40dc4d
// input: apps/web/app/(main)/plugins/page.tsx 70db38777460fd38bb09b81fb8c84060a6ff146c050cc4c30ab05c7048f2f264
// input: apps/web/app/(main)/pricing/page.tsx 5e5dea890556bdabeda37bcb60beac95f87c99dd370b9e4cadf1be636f7d6755
// input: apps/web/app/(main)/products/page.tsx c2d683f44fe1bdd7ee3fefc13ffb2fc845fa65d3a6df6c647c478fd6dfbf522e
// input: apps/web/app/(main)/publish/account-pool/page.tsx 57dbbb875a5a4251d0aff76709ea33c1d19d417cbb0daa450e31ffc1647df934
// input: apps/web/app/(main)/publish/accounts/page.tsx 44274757ad126b37f01fa64a123881d307560690045f53aad2e8ef3c9218a5f0
// input: apps/web/app/(main)/publish/ai-draft/page.tsx e6420d0a38d9b8780bfdc3bfeedd18bdf8fc4746a8fc81a3123adce5395b8f28
// input: apps/web/app/(main)/publish/analytics/page.tsx b1ce4dcb81bd3cb3a6aa1bd812333c3ee5951bd50877ce9411b563689a7f9621
// input: apps/web/app/(main)/publish/calendar/page.tsx a864dedc2992b37a892d70760268c6cad84da94a7c6115a8364c2ef599a22bd8
// input: apps/web/app/(main)/publish/history/page.tsx 6baccfb37005ab4c1afb12ab0fc3c4431de63af0d2706daa1ae4c7b7b4090769
// input: apps/web/app/(main)/publish/koubo/page.tsx 7f079b3297c4fdaeddc35790d3461924191fcadfb3469870b785bf87dbeb354e
// input: apps/web/app/(main)/publish/monitor/page.tsx 4bca1b262242d7878add024b1e71f16a214a70f7625a5f2892e007a42cc2b47f
// input: apps/web/app/(main)/publish/new/page.tsx d2fd04c31cdf3057adec155294b6d78f55c9cbf56758bc1d71810b40ad64b821
// input: apps/web/app/(main)/publish/page.tsx 94fa0129a4e1c5df7c436e0da9de38cf09430cc3fd039d16d092a5843b870c14
// input: apps/web/app/(main)/publish/wechat/page.tsx 77df9a89ba5a864269c8b090df4ed4ca755f9b0514b18d4642b5a9bae1b06d99
// input: apps/web/app/(main)/publish/workspace/page.tsx a1c898e0567c1a1df90aaf7d982bd11bccccda1271119433dabd28349412f438
// input: apps/web/app/(main)/purchase/page.tsx 9b9037ab03cbfdad16c70fbc52f51f7030a69d6b495c8eeb7b35eb5fe0765d5d
// input: apps/web/app/(main)/ranking/page.tsx 0f6218843d9700d5273604c9e4f818231c2ff3e0c74e07483fbea46850368f3c
// input: apps/web/app/(main)/rea-capabilities/page.tsx 8bc705c4681c65f5d11dcb2af615f13ea99d2787a82241cf8e75aa5c58456d17
// input: apps/web/app/(main)/recruitment/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/recruitment/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/refund/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/refund/page.tsx 2b906c1aa7749621ec8d46babb5326badfedc3be202cfbd85a846d24bb791ba6
// input: apps/web/app/(main)/registry/page.tsx 8ecd42b3acd8c86dd92891ec0079110d69fb2ce612a1b6b59b5f873fa59b7104
// input: apps/web/app/(main)/remote-terminal/page.tsx ee8094697ac3ce3cad15d3eb5341396b30ad5ac71bd7b1018d016894307666c3
// input: apps/web/app/(main)/remote/page.tsx b1733cbace424af2b4cc6809df6f860650990e97a3ad0dd50e49493b54c870c1
// input: apps/web/app/(main)/repo-wiki/page.tsx 4d52e5f17ad1fd82a23e485c3a4af2a6a93d5810e5116e3b6cfa04126d711ae3
// input: apps/web/app/(main)/resources/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/resources/affiliates/page.tsx 328a1d143d0a5cfb197748ca15940ceac786a31ad6d511f0bac8caf1ba7cfd3e
// input: apps/web/app/(main)/resources/edit/page.tsx d4487ceb3140a3e02d8c6f696f4296d41e56f72615c04b0d0fb5a7ba3959440e
// input: apps/web/app/(main)/resources/page.tsx 34e5511b3864f3725bf079dfc7c68d0aad7b91f6e410101180343dc6d46ccac0
// input: apps/web/app/(main)/rules/page.tsx e8e317da7b0d071e47801e93643768ce86ada82117db965915294c3ce60bee41
// input: apps/web/app/(main)/s/[code]/[[...pagePath]]/page.tsx f2faa58dee17e642711bc6a249c8d6e7e8f6b5bd497ed8798a2b6cf71e39c0e7
// input: apps/web/app/(main)/sag2/page.tsx 38943e801918f31f7e70962aa33eb32883297d8e3559c8010ef2e76edf559137
// input: apps/web/app/(main)/schedule/page.tsx a0a83fd77eb40e5b6bb27e37c441b40349fd2ded27b71aa0450fe38680c1c95d
// input: apps/web/app/(main)/search/history/page.tsx 5fee044959188e2ef0acb968f28b4000209499a4058e383863150fd12110cdce
// input: apps/web/app/(main)/search/page.tsx 458833b9ff1c060de0df9b55944e046853700042deeedd45426f49e3d0fa1f35
// input: apps/web/app/(main)/services/page.tsx b54ca5c46d6700ea0fd78c5cac5efde5d04098a2be51feba7d745667d6dc7c8b
// input: apps/web/app/(main)/settings/account-deletion/page.tsx a5e0725d8c3750b1a4044ec4beb716effc7ae1abaf3fb97308adb1573a0c023e
// input: apps/web/app/(main)/settings/agent-security/page.tsx de2dbd96167ce6579440928f3e7f58f05728ea2118f0ef15846a9be5129b510f
// input: apps/web/app/(main)/settings/api-keys/page.tsx 20cdcb4f0f156e1bc064f0fdfda8b0fe64968f25b8420a669c92417f770be294
// input: apps/web/app/(main)/settings/authorizations/page.tsx 921b440492eebe04375d2a5cdea89dd1ab4cbe5a4e4cabf8c85d730da5938bb0
// input: apps/web/app/(main)/settings/billing/page.tsx 5012c181532a0f564d48bdbfe6ea242d975c7e374f8d1159727017efd8a2abfa
// input: apps/web/app/(main)/settings/connected-accounts/page.tsx 44eac06e53507558b0b7992c44bac24cc449ccbc21a00a6e43f52bc28af2399f
// input: apps/web/app/(main)/settings/data-export/page.tsx c601efb639b3729526a7d7d423f357acd5e8882ce7ea4857716b0597e71557a5
// input: apps/web/app/(main)/settings/data-rights/page.tsx 509f7035f45d44559dc2f66c3376cf052e9fd7be148ec8e6e2dd98446cb3aa46
// input: apps/web/app/(main)/settings/devices/page.tsx bf18422a96076621ef1422794b54d9013cf90b3c179edca5f693fd4ddc4bb699
// input: apps/web/app/(main)/settings/gateway/page.tsx 9a4af6b9d0326cb5f4932d490e29c44bfe79fe6a8ba8c148c3e972e74a8c9807
// input: apps/web/app/(main)/settings/icp-record/page.tsx 6524629dc5a9d07d534922c7c447a7ad8e5f18f3fcb2540fe5a81bc69c287d4e
// input: apps/web/app/(main)/settings/import/page.tsx 05134494be7ee8342d96b1f4248fffb57f82274a8c236619b9bcec156590b1dc
// input: apps/web/app/(main)/settings/llm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/settings/login-security/page.tsx 02da155187e440e2750a3b09dda4febf6d4c67de79269843a55129f8016acfc5
// input: apps/web/app/(main)/settings/model-record/page.tsx 851cb5df7c531d13581647139c48fd23b71b338ac4cd2be867d613d253e80b90
// input: apps/web/app/(main)/settings/notifications/page.tsx 739cee2e449662b28b95cbb38ec6cf6b2791a7da026e669194172115ef1c6948
// input: apps/web/app/(main)/settings/page.tsx 94a87ca276bccb53eb9883eeed1f9bc5bd0039059756466bd5cebbb7fce13a7a
// input: apps/web/app/(main)/settings/preferences/page.tsx 8f00f61564a9a2e3573afe4f11d100af916bd82131341522a8d11e2d7179f82b
// input: apps/web/app/(main)/settings/privacy/page.tsx 428a8f383c9061a04c8c2d8823f11642522a1bbcb746f14bf3b8bf008b23e6e9
// input: apps/web/app/(main)/settings/security-log/page.tsx 9f107e7b7ecb0448d2c26090a5f716beaaa0d060b8041ff686b40a1f16939a3d
// input: apps/web/app/(main)/settings/tenant-apps/page.tsx d3d2d105e3b13546900d53dfe0c970dc242606babd0896b6716808a3ffc29ce3
// input: apps/web/app/(main)/skills/market/earnings/page.tsx 00099b8f1075a5959e7eb961ef9e1de7a31309738d0d7a2b3e0762374e55dff2
// input: apps/web/app/(main)/skills/market/page.tsx 19579a2dede7b9d766f079f7463b3a2878c14b57658693ca1c05d8105c4065a3
// input: apps/web/app/(main)/skills/market/purchases/page.tsx 822edf261ee7dd429cad94ff68ffb3d269a5ff0795ec64a37c802216542eeea8
// input: apps/web/app/(main)/spec/[id]/page.tsx 855a1e13e761cfcd9e478fe9baf9e768f1318bd7e2bc3dcd103d18bfb0007bde
// input: apps/web/app/(main)/spec/generate/page.tsx 794c96f788fd52782dfc87afcbc4fb8596da07a7d09c87379466ce417ea46b65
// input: apps/web/app/(main)/spec/page.tsx 011ea35363b90dcfb4142dc8325e03643457b653e09ec03c4f83afb225323ce2
// input: apps/web/app/(main)/spec/templates/page.tsx 96e0442eb4f020d477f6e22b1784af1abcc4bfd7026493fd11e381312b1269ed
// input: apps/web/app/(main)/sponsor/page.tsx 68880f94f6ba6021dd6f4353d3fd40a8b20ed6a6fa2dd24738f63b42aa01a3cd
// input: apps/web/app/(main)/stock/page.tsx 0ae63e248d17c382601dc63e43cbfa9f5431a1a25f9753eefad2993ccc5aa249
// input: apps/web/app/(main)/subagents/detail/page.tsx 984254f7629aa023a7c03c41296bd1170dd8a986e7d14635b8beb70d4b844a35
// input: apps/web/app/(main)/subagents/dispatch/page.tsx 0f2d6558484a94cb835bae1ceb09f5935d8b13f2e29b22b6497d8d5ae84ffadb
// input: apps/web/app/(main)/subagents/page.tsx 7ee4c13af6d76993c3c2539d3f47f3db605ae0e2c65ccc131703004e88478579
// input: apps/web/app/(main)/subagents/topology/page.tsx fcd3760f64582979796ef970ae9e5b328c25d51a717041bc09ca48e6c68c5303
// input: apps/web/app/(main)/subscriptions/page.tsx 24a0648f69db6d24f6bf4ac3bc56ec2406c5d93c0ebc6854cf652f708ee04778
// input: apps/web/app/(main)/super-agent/page.tsx 0cb857f405f8d03a2bc9b0db6016ad5d36d581d3008ff6c7e56de620bcc99dc4
// input: apps/web/app/(main)/support/page.tsx 53f9b6fd142cf284a1f6c84e87a2b1dc4201429826ed0b1eeba97d0ecf844b88
// input: apps/web/app/(main)/tags/[slug]/page.tsx d5edce4d9fea817d0ef01c52d6cabc276d819f463e3d377e7b52aa60f3301da8
// input: apps/web/app/(main)/tags/page.tsx 93dffd30ac9b3404e25112c94f1b91b78399d81e76761a08f25d2ed3d40d4c29
// input: apps/web/app/(main)/team-knowledge/page.tsx a41fde6468ccdf12ef2fe8cf264fa7f5fde4f65517612da6dc1e85c3887d25f0
// input: apps/web/app/(main)/team-memory/page.tsx f45bad5e097c20e81720816d5de5f9c7b2e89a8869fee850ee6aa9aafbbb88d6
// input: apps/web/app/(main)/teams/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/teams/page.tsx 46378161aa8c62f43d868446fa0144f5d5e71681c11e4ec2b89c205e315112b9
// input: apps/web/app/(main)/tools/exchange-rates/page.tsx 0aa4d86ab9d852ce9d294d744c4f259c2bf1700c02bc559d127e224fb3cbb38d
// input: apps/web/app/(main)/tools/page.tsx 01601768ec66a85e9f06f5256214f68d4f4d9afa324e4d7c4cc1f8b2cb397c95
// input: apps/web/app/(main)/tools/pdf/merge/page.tsx 1b03551b07a185c5f5065dd0926cb91829a1ee6017bf279b2ad7e84013a05773
// input: apps/web/app/(main)/tools/pdf/page.tsx 1a6378565de92f86e34999f2902c8279ea9741d5e5455c86981a2d540cdb05af
// input: apps/web/app/(main)/tools/pdf/split/page.tsx 2dbdb757759466f89955878ade8c32c9b4a6e4d3b2eb5ca8f08dbf8c637ae41b
// input: apps/web/app/(main)/tools/pdf/watermark/page.tsx 9110ffa2b7ea0be4a1e515af4b0a10db633a9e9a199715d34f99323610002ecb
// input: apps/web/app/(main)/tools/voice-stt/page.tsx 8c439027a3785bc1c8cd373698e9c99de748694278451678c18c5346c9115221
// input: apps/web/app/(main)/traders/page.tsx 5a4ba6723e453949b0ad85e4b4bc44b7150be5353fba9e150121c2af91dc4063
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
// input: apps/web/app/(main)/user/profile/page.tsx d61e175cabb7448a56ed25d848c6273262d173f908f6bbb7e2e417c610a5dc9f
// input: apps/web/app/(main)/user/qr-code/page.tsx bc31e83e1d0f357a720c24a67c748a22dedf3daf35b97b00720df96c0d91b2d9
// input: apps/web/app/(main)/user/realname/page.tsx 6c1f542fb5096cf155a0ffce661b4d4b04370f05181ea49e9c11c5191add4f12
// input: apps/web/app/(main)/user/sign-up/page.tsx feabf08773f9c751a106718fbfcfc0309bd984de83e924e3875342990ed1b59b
// input: apps/web/app/(main)/vip/details/page.tsx d4a663c1f7dff816a226cba08b4ed2c393d72f536433c3f3947f7ab71de61e9e
// input: apps/web/app/(main)/vip/enterprise/page.tsx fa6b4b8bfdde880f8a966ca169d83358f1e12f69e3af584c6e97d22271361744
// input: apps/web/app/(main)/vip/license/page.tsx 1833886c3723f477b6dadd5216a51aec67525b8812d20a2f41266bea53007e0d
// input: apps/web/app/(main)/vip/page.tsx c2a3f089bf5b31c3a501572eb7a5615bd0c9276171c8926e73f69e8198990348
// input: apps/web/app/(main)/vip/referral/page.tsx d8b94b41cab1175dd0b04d30cbd9fcf96e41d7ae06fcf2708fbd3f0c2c7fd7ac
// input: apps/web/app/(main)/vip/refund/page.tsx 370a35008f2e7725fc536d4e88c3846e998d2fde4545b2e7b853037fbf63fe10
// input: apps/web/app/(main)/web-tools/page.tsx 8cac186208d57ee07ea8cb6337657fa5ef1902c6444d43e87dab29aa9197285b
// input: apps/web/app/(main)/wiki/page.tsx 0caa584952b1762aed3f2837315c9bf21c5b4af4be5238395bb842174614c7c1
// input: apps/web/app/(main)/workflows/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/workflows/instances/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/workflows/page.tsx e0a788476265d64b8308ec9e2dbe7f7779355949c4db57cbcd9cc3ff76d21ead
// input: apps/web/app/(main)/workspace/[id]/page.tsx b330c9935005088804694b94d2710b7e8a9dddd834ac899f9223cae78dcc82a1
// input: apps/web/app/(main)/workspace/page.tsx 89a9941c5386799a9e0f59fd7a2919c3ae871dc41c40c4a738fcd5e83e079a88
// input: apps/web/app/(main)/workspace/permissions/page.tsx bd86db83b1b1581210e886648a9a1ab8aa955fde5cbcbcedfe9c0fefec08bf6d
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
// input: apps/web/app/m/master/page.tsx 8deee1a35b7e7c680ac9de98e76b17abf5f6c8980c5998fff0850cd134bc188c
// input: apps/web/app/sso/[provider]/page.tsx fd34930f90d675b52341e38b24b81dd11ee6927b07fba100795a7406f63b748a
// input: apps/web/app/sso/auth/page.tsx da8aae919be02a23b2674f4e69a1ac38aaa6f53e854c63eb7d0eebb86ff01774
// input: apps/web/app/sso/dingtalk/page.tsx 64f99922068bb205c61f970f25e60d57130099226a50b9e87cdda19264463459
// input: apps/web/app/sso/login/page.tsx 21481e01d3da5a4832d7862a1e6fef62bcedd41cfdee76c0da05580892053077
// input: apps/web/app/sso/mobile-auth/page.tsx d5a998e445c5b8efb2cc3ec3797807a5ee5af908c7dddb64141c40c1ecae5e95
// input: apps/web/app/sso/redirect/page.tsx 1a108c9e49e7f97987dc4c2cda156bc9d47187ea98d5ada54d834a0d7be0128c
// input: apps/web/app/sso/register/page.tsx da8aae919be02a23b2674f4e69a1ac38aaa6f53e854c63eb7d0eebb86ff01774
// input: apps/web/app/sso/wecom/page.tsx 35efcf616fc264c76204fb3d155f464682cd239b37965652b930391e0e7144b6
// input: apps/web/app/status/page.tsx add16fe7de067a0f771e2f638c6e22a12600f80e0bc061f42f46c96b6604c71b
// skipped: excludedTopSegments(sso|h5|api)=9 pages; duplicatePaths(保留先扫描到的)=0
// generatedAt: 2026-12-30T12:53:18.038Z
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
  { path: '/admin/edu/learn/recorded', param: false, group: 'admin' },
  { path: '/admin/edu/learn/records', param: false, group: 'admin' },
  { path: '/admin/edu/learn/remind', param: false, group: 'admin' },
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
  { path: '/admin/relay/agent-cli', param: false, group: 'admin' },
  { path: '/admin/relay/agent-library', param: false, group: 'admin' },
  { path: '/admin/relay/alert-rules', param: false, group: 'admin' },
  { path: '/admin/relay/artifacts', param: false, group: 'admin' },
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
  { path: '/admin/relay/plugins/auth', param: false, group: 'admin' },
  { path: '/admin/relay/plugins/market', param: false, group: 'admin' },
  { path: '/admin/relay/plugins/runtime', param: false, group: 'admin' },
  { path: '/admin/relay/plugins/search', param: false, group: 'admin' },
  { path: '/admin/relay/privacy', param: false, group: 'admin' },
  { path: '/admin/relay/prompt-audit', param: false, group: 'admin' },
  { path: '/admin/relay/routing-groups', param: false, group: 'admin' },
  { path: '/admin/relay/tasks', param: false, group: 'admin' },
  { path: '/admin/relay/user-attributes', param: false, group: 'admin' },
  { path: '/admin/remote-power-audit', param: false, group: 'admin' },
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
  { path: '/download/:platform', param: true, group: 'download' },
  { path: '/drama', param: false, group: 'drama' },
  { path: '/earnings', param: false, group: 'earnings' },
  { path: '/edu', param: false, group: 'edu' },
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
  { path: '/hr', param: false, group: 'hr' },
  { path: '/hr/my-attendance', param: false, group: 'hr' },
  { path: '/hr/my-expense', param: false, group: 'hr' },
  { path: '/hr/my-leave', param: false, group: 'hr' },
  { path: '/hr/my-payroll', param: false, group: 'hr' },
  { path: '/hr/my-perf', param: false, group: 'hr' },
  { path: '/hr/my-training', param: false, group: 'hr' },
  { path: '/image-gen', param: false, group: 'image-gen' },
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
  { path: '/learn/me', param: false, group: 'learn' },
  { path: '/learn/me/certificates', param: false, group: 'learn' },
  { path: '/learn/me/my-articles', param: false, group: 'learn' },
  { path: '/learn/me/my-asks', param: false, group: 'learn' },
  { path: '/learn/me/my-circles', param: false, group: 'learn' },
  { path: '/learn/me/my-lessons', param: false, group: 'learn' },
  { path: '/learn/me/my-resources', param: false, group: 'learn' },
  { path: '/learn/me/notes', param: false, group: 'learn' },
  { path: '/learn/me/offline-records', param: false, group: 'learn' },
  { path: '/learn/me/papers', param: false, group: 'learn' },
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
  { path: '/member', param: false, group: 'member' },
  { path: '/member/addresses', param: false, group: 'member' },
  { path: '/member/coupons', param: false, group: 'member' },
  { path: '/member/exam/record', param: false, group: 'member' },
  { path: '/member/exam/sign-up', param: false, group: 'member' },
  { path: '/member/history', param: false, group: 'member' },
  { path: '/memory', param: false, group: 'memory' },
  { path: '/memory/:id', param: true, group: 'memory' },
  { path: '/memory/new', param: false, group: 'memory' },
  { path: '/memory/scope/:scope', param: true, group: 'memory' },
  { path: '/mobile-dashboard', param: false, group: 'mobile-dashboard' },
  { path: '/models', param: false, group: 'models' },
  { path: '/models/channels', param: false, group: 'models' },
  { path: '/models/eval', param: false, group: 'models' },
  { path: '/models/openclaw', param: false, group: 'models' },
  { path: '/models/pricing', param: false, group: 'models' },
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
  { path: '/publish', param: false, group: 'publish' },
  { path: '/publish/account-pool', param: false, group: 'publish' },
  { path: '/publish/accounts', param: false, group: 'publish' },
  { path: '/publish/ai-draft', param: false, group: 'publish' },
  { path: '/publish/analytics', param: false, group: 'publish' },
  { path: '/publish/calendar', param: false, group: 'publish' },
  { path: '/publish/history', param: false, group: 'publish' },
  { path: '/publish/koubo', param: false, group: 'publish' },
  { path: '/publish/monitor', param: false, group: 'publish' },
  { path: '/publish/new', param: false, group: 'publish' },
  { path: '/publish/wechat', param: false, group: 'publish' },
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
  { path: '/web-tools', param: false, group: 'web-tools' },
  { path: '/wiki', param: false, group: 'wiki' },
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

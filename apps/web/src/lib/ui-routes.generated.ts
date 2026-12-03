// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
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
// sourceCommit: 688817afb5aaeb82d7d422d77218f30fe80b0c41
// inputsSha256: 97ffad3cf3bd3146d1adbd4d53ff57c5770a78ad0da47e49d580a8545cd56485
// input: apps/web/app/(auth)/apple/callback/page.tsx a0e91595e8f40beac6712a78d3dbc113acd5a68e7a1fb1e97cc8ef76bce6d957
// input: apps/web/app/(auth)/callback/page.tsx 51af393e95c43a17d08f243041dc15d9dc56a625ae5a8b374d570a252a10b775
// input: apps/web/app/(auth)/forgot-password/page.tsx 1d4561fb32049e6f1ec9d6c898c8d39bbd76bf933e5e50a0cf194e698edbf0f9
// input: apps/web/app/(auth)/google/callback/page.tsx 067b9e2f9266688679351b5af94bb0cdbf072fce5cd5661fb5e97a5e74b1d142
// input: apps/web/app/(main)/a2a/page.tsx c63adadac370f2306bfaf33eda4cc3372c539e422947f5952d865f92bc34bd07
// input: apps/web/app/(main)/about/page.tsx d3261cb90db0d9beaa998b7576f6864422a982980f8ef37166a53ac604c5edb0
// input: apps/web/app/(main)/account-pool/page.tsx 8be0c08f1194e152c9d006035f05046ad1e48b83595d2ac8dad8c1f431940847
// input: apps/web/app/(main)/activities/[slug]/page.tsx 5b2feac9c216abee8beac288b92a053b687c268f15054f2496260c71954fb3d3
// input: apps/web/app/(main)/activities/page.tsx 2c1a38e737e8667320f49440f6e5f70bfaa218024816658c6a06856ba5a62def
// input: apps/web/app/(main)/admin/about-us/page.tsx 135d70b48a5b90d911cf68e0db82fc03048ec96b606dce562a13b18c52c982a6
// input: apps/web/app/(main)/admin/advertise/page.tsx df62bf069daaeb425a1ebddd87306b91cbdd30a44ec58ec0c431a31445ddcdb0
// input: apps/web/app/(main)/admin/agent-rule/page.tsx 469f7df5dc1ba7cb55e9f0d97b99b449ae8ceb5b4e98844a02c234df376cd037
// input: apps/web/app/(main)/admin/agent-rules/page.tsx 5b254815c3ea8c13c65cd8e5f93581b1f4999ddb04d1a684ea9bfb3855ec8896
// input: apps/web/app/(main)/admin/agent-task/page.tsx a9309e85525b63d8cd2bb794a86a8982e993daec783df6b77600fc52f4fc6639
// input: apps/web/app/(main)/admin/agents/categories/page.tsx f90574976d50ab66cefdc29c091714e7e9c980099ca487ed7202c84a6b8516df
// input: apps/web/app/(main)/admin/agents/examine/page.tsx 6acce01c0f481c45e009e8f1f83ffffc830298b61b6ad7730aacf7d949f1541a
// input: apps/web/app/(main)/admin/agents/page.tsx 6a637c9a997489138ac37cc1275c4113df851ae4954c0352915a7e4f19105360
// input: apps/web/app/(main)/admin/agents/settlement/page.tsx 30fa487b74171e00d118b0c3740a5be448fa867b60408737766e91e11aff165b
// input: apps/web/app/(main)/admin/agreements/page.tsx 619f42af69cbedfcf0ba90ced26d465a229f92c1eaa3a798559db87d1bfe315d
// input: apps/web/app/(main)/admin/ai-cost/page.tsx 14dbb1db888a4f6aca5667e0582b25b79019d92e75d1f6c41b9355bc4ab1f9ec
// input: apps/web/app/(main)/admin/ai-feed/page.tsx 4ada79158a8a654331ddf6bd2abf6899a6d1bc0c6a7322ee8e8228d30dfac050
// input: apps/web/app/(main)/admin/ai-gc/page.tsx 1c51940850f83a65bec6f5b24e96a956250b886f4d46423ff3ab63f496fce2a3
// input: apps/web/app/(main)/admin/ai-metrics/page.tsx 9594e6d540895d66adbda99e550e4f60730cbe02b33dc1999f26e20597e46498
// input: apps/web/app/(main)/admin/ai-models/page.tsx 5609f6605fb99003c29796207649b6d81cc17de34edca601f51b37027a5e35e1
// input: apps/web/app/(main)/admin/ai-pricing/page.tsx b321c50e6d8331e76ab4bd4a0c2c2e3118fd1af3b28986ed72024ce70eacf5d7
// input: apps/web/app/(main)/admin/ai-skills/page.tsx e8961b8d912b50bd6e880dddad83398636a8dff432765b43c09d68c523ba0f72
// input: apps/web/app/(main)/admin/ai-world/sites/page.tsx 774551ceeb63ca4b929df6d2e4befc5a79dfdcd190041d92251a5b27ec30f55a
// input: apps/web/app/(main)/admin/announcements/page.tsx 370185874029da1dc00c54798e62808cfdda9953082ca74eed31c4bcf978b23d
// input: apps/web/app/(main)/admin/api-debug/page.tsx 9a175d1ea6b0eeb08ed4a2523017bbf9aba1a42b09b2b9905c238c54f117d39b
// input: apps/web/app/(main)/admin/api-groups/page.tsx b958c2b89ba3f8e53b71050b38b3376f9358b95327cab4b0348448aabb2a9924
// input: apps/web/app/(main)/admin/api-logs/page.tsx a7a0135a17f8b46d59853f3f768d98c9157ddfcb233ed6c27b87adfeed7c6891
// input: apps/web/app/(main)/admin/api-platform/apps/page.tsx ee29a19ecc2ce00d218cf9c840d17757574a9ea5f4a8b60245dd7504553d0c52
// input: apps/web/app/(main)/admin/api-platform/billing/page.tsx b5f11deb81dbe6a67a2ad91ceaff5f78e1f29a510fe8f31f80a677bdfac15c46
// input: apps/web/app/(main)/admin/api-platform/packages/page.tsx 75df594456a0ce09a9567e422a10bec6dcd49d95e914aebffb0314518aad4409
// input: apps/web/app/(main)/admin/api-platform/usage/page.tsx 664999da0f3eb4483a943a22b999b38bfe1272004ca9dab0faa8ba378b552463
// input: apps/web/app/(main)/admin/api-usage/page.tsx ebaf37e10b411d0ac0c8f6857f224d34f42ec572bc62789cb66ec5c2171fe6c5
// input: apps/web/app/(main)/admin/articles/page.tsx 3da26ae1e98cdef544b5b14379cdbba5a28a41f03f2804ea1580bbcf55d27a58
// input: apps/web/app/(main)/admin/asks/page.tsx f7e174ed3483dc520b8ac8a3bd72fa46b1459214483764179f2582fbee350f9e
// input: apps/web/app/(main)/admin/auth-accounts/page.tsx 36c87f1fb7d32000ef9e65b08c8197ac3dab1974d50f9dc2c57a037ce942c5d1
// input: apps/web/app/(main)/admin/auth-dept/page.tsx 9e20ef777d6667adb8984b3273b29dc63d5aa1fa1db676a209aca7277df130ce
// input: apps/web/app/(main)/admin/auth-find-info/page.tsx 4222d3b5b493c5f02bdfc7e54b6f8d593827658e0552b7525c2038961407bf4b
// input: apps/web/app/(main)/admin/auth-role/page.tsx 54c125472c5e0bd2c0a5c1bfd3d88578db61ea649b337ce91fe972824cf967f9
// input: apps/web/app/(main)/admin/auth-user-vip/page.tsx dae7a2634686c65e4c8d8b888c9fb6860abda45555dedd28c7594692c1c42080
// input: apps/web/app/(main)/admin/auth-veri-codes/page.tsx 5bf62472dfcbfda9144d6aa90cbd26bbb1278e0a5ab0a3632f714751cf5a53d5
// input: apps/web/app/(main)/admin/backend-health/page.tsx 335d36614339d0eec16c10620de2970180c49650c1b5149466d5471ae653271f
// input: apps/web/app/(main)/admin/backup-jobs/page.tsx 044a913b727225ac97a37201a405851366cd5eda57dfc8bcbba3267d3e0ec726
// input: apps/web/app/(main)/admin/behavior-analytics/page.tsx 739fbdf6ed3a7e942a7d279f9aa9a6134d98aace17b6b762f619702f34aae9af
// input: apps/web/app/(main)/admin/behavior/page.tsx d2e422868f64cdc6a400a045f4262b8b905d532830ac14b5b8dfaf6c467e9336
// input: apps/web/app/(main)/admin/bi-dashboard/page.tsx faec9853d64b4c279f359e3038df0c6896e9dd31ef78d4b1669797544d311663
// input: apps/web/app/(main)/admin/carousel/page.tsx f4278fe82cae4da04f31d16ca439d2e12a8d5c62be97da608fbd395d63d29a60
// input: apps/web/app/(main)/admin/certificate/page.tsx 2a6e7b2b25017f530b26ff303580a84bbb3f2fd802a36ed116700b6a4b9b7fe7
// input: apps/web/app/(main)/admin/certificate/templates/page.tsx 0f94726990d973ad4eeab4f614ab82ac157e5fe4e74bf03acc21a25d43b3d422
// input: apps/web/app/(main)/admin/channel-quota/page.tsx 87c57241ac4d583f5d05ab5566d2118e19204c660367d0423abcfa7861740d17
// input: apps/web/app/(main)/admin/circles/dynamics/page.tsx 9c839b59571ab1f2e7eec3cd61102165c4b67cace341a64297b5f27c22dcc5ab
// input: apps/web/app/(main)/admin/circles/page.tsx d2b9700a00f4b4ebaf6a0a7a89b07d148667dcccbddd8a161ff0024c1088245f
// input: apps/web/app/(main)/admin/clawdbot/analytics/page.tsx e6ab4a5c9308fe4026338a024c6f938fb1c0d64ec9b3ba33c0b1cad480eaf80e
// input: apps/web/app/(main)/admin/clawdbot/bots/page.tsx dfdb6a34b3643e2be1a208a0d44813b3fefe917c9975073d8b3f66918ea56aac
// input: apps/web/app/(main)/admin/clawdbot/health/page.tsx bfa695bc1f7fad8485520adfcfddcb19e208e09ef40596c797f57a5c572636aa
// input: apps/web/app/(main)/admin/clawdbot/messages/page.tsx 8ac35d4a3d9d327fc270430fec6b827d99c4029cc9551c32a7229a703ad7b8af
// input: apps/web/app/(main)/admin/clawdbot/page.tsx 515f609b82b06c64e5ffd3a2a9ef8a8571b4e01b69143855c4a4c792f9218cba
// input: apps/web/app/(main)/admin/clawdbot/permissions/page.tsx 423452d08c3c1d94c3e22b18a0769a1fb0108cafc96ccc9610035a7f09b4414b
// input: apps/web/app/(main)/admin/clawdbot/sessions/page.tsx bdd8c6f0dd4d2a0726110263ffd0c1abe27f52f389248c3b6bc772b89b6f4612
// input: apps/web/app/(main)/admin/clawdbot/tools/page.tsx c96dd9a147b98397f9cd47656d448c9d642c8bc6d95e651528f4ea224e485812
// input: apps/web/app/(main)/admin/comment-logs/page.tsx 5b68b9442b9986c125a0491bf2f7baa7eb3494a68e2b92db04711965e21b3d7f
// input: apps/web/app/(main)/admin/comments/page.tsx fb58a91126ef8e2f70dfe4e4e9cdb2f2bd435272584b2e715e3966db00fb4ea2
// input: apps/web/app/(main)/admin/configs-spec/page.tsx 0aff7b80b097b2828f29721f41a110cd20d7a82bf87feb97f386f0402f4ddd90
// input: apps/web/app/(main)/admin/configs/page.tsx 51dd66e837a01f556c263ccf5b25f48efec32222f67729fca7ef6510a6882b37
// input: apps/web/app/(main)/admin/contact/page.tsx bce12057cdf747ccca73403afc9e6cab3d3564fd0f11dc7c16998a24147698aa
// input: apps/web/app/(main)/admin/crew/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/admin/crew/page.tsx 8d44f3fb7e8e44c4bf6cd903d1d27949fff7aa0bdaa70206dc99af7548ee4caa
// input: apps/web/app/(main)/admin/customer-service/page.tsx 8593e5b6abcaa1fcd46620ce5fc3bf48e4448c10b71a8e6f126493569634d935
// input: apps/web/app/(main)/admin/dashboard-stat/page.tsx 38ee4a9d59b3d25023602fa29ef95fe67c4ab40e2e8017802ef132836c7f8590
// input: apps/web/app/(main)/admin/database-optimization/page.tsx 7aea9736d7d5b33de47fbf9a05a5996aa85ff9c9eb8b76fe66d36e236b09e222
// input: apps/web/app/(main)/admin/demand-audit/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/admin/demand-audit/page.tsx f70e3dcda3c8198bbd60644f40dc56c4ebd156f8a12b482849bf67f53c96c8cc
// input: apps/web/app/(main)/admin/demand-square/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/admin/demand-square/page.tsx e09278cb29add38e283067080bb20db63bb4fa33fa9df9769f50a691474933c1
// input: apps/web/app/(main)/admin/deploy-diagnosis/page.tsx 211a441286b19244c16b359bb8080061a022af7a8d6c60a91a2fa2a4382cd064
// input: apps/web/app/(main)/admin/developer-link/page.tsx 50e5d4647e3920308e842bf1da0fd550ba61e2a6f1a6ffe6afbf85740a25a2d3
// input: apps/web/app/(main)/admin/developer/page.tsx c9958a26a69e4169748133b2f26398e2e603f74f612dadc80ed8861e6b94fb80
// input: apps/web/app/(main)/admin/dict/page.tsx 6a4beab3345ad0fe0a13d00f0a028eb34bbc5596e109e33bcea6705cf8c8b9a0
// input: apps/web/app/(main)/admin/distribution/orders/page.tsx 19d343f714335bba6412e6bb5dfef934776984541bdf9f327ec7f3eb896cec0d
// input: apps/web/app/(main)/admin/distribution/page.tsx 7aee9ecd9e27613d9ce1b781c987e7b4016d4ba9f6ba5c33e5a58f1642de110d
// input: apps/web/app/(main)/admin/distribution/rules/page.tsx 4c5f56124edd121635cebfd760ec7c72947507f98da6ee669944443005c15d24
// input: apps/web/app/(main)/admin/distribution/settlements/page.tsx 08fb797f171982b21f51ceadf4522739a963424eb34feff10dc4e96a491504db
// input: apps/web/app/(main)/admin/distribution/withdrawals/page.tsx b6521a96369a1144f14d83648e9c75c8cf45d57b9a23770708b97b859ec9f02f
// input: apps/web/app/(main)/admin/docs/page.tsx 026a6fc69bf17b9102527d9a762338acbdde36a510d460232eff60deb448c0ef
// input: apps/web/app/(main)/admin/downloads/page.tsx 1270de59c3a6f2de34e288c5a7778f9159a0bcf1c7a592ad1c28091654bc2aa3
// input: apps/web/app/(main)/admin/edu-settings/page.tsx e21304d0f9bd46e3784dd298f7831820d2550f1bfd27796b1d5c17fbe0e50f0c
// input: apps/web/app/(main)/admin/edu/answer/card/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/admin/edu/answer/online/page.tsx ca2de3057c04fc8ead9cdc3caf17bfd3684f4532ed3ee411c21006ebc172f0ea
// input: apps/web/app/(main)/admin/edu/answer/page.tsx b18532a38ce777c24ab3f7d20579dfa1971b0a61972b66ebfe8f6f3462cf4997
// input: apps/web/app/(main)/admin/edu/answer/programming/page.tsx 13d0f4112977c250c2a22a77b386f8815cc58dd1e384716eb826bcddc4bc99c9
// input: apps/web/app/(main)/admin/edu/certificate/issued/page.tsx 7fd89a8c32b655f8acd434727ce795005ff5192eb162f7d4d99fb49fb7e04083
// input: apps/web/app/(main)/admin/edu/certificate/page.tsx 67dcb559707cf199b5e401dde49e65404ff5bc4929c2092a7d7f59882762ae10
// input: apps/web/app/(main)/admin/edu/certificate/templates/page.tsx 074c762fa716563af41b9ba0a007c89ddf39b08a369e80c81adc03762d9831f7
// input: apps/web/app/(main)/admin/edu/class/members/page.tsx acedbb5d69545896645577f661f038759baca32d14d017bbd4ec497bdb92b99c
// input: apps/web/app/(main)/admin/edu/class/page.tsx 538b19aebe2286b7fd22c558f56eff433fad36ffe0ea0d860da8e97d8e46a80b
// input: apps/web/app/(main)/admin/edu/class/schedule/page.tsx fabeb3294652e35644d8412d5732ae49a677a4324f3cfee39c535f5fc9e6f928
// input: apps/web/app/(main)/admin/edu/course/audit/page.tsx ed2a7d2493cdbe0c7e50a545f5778cf23c9b5600de32c772bd778544025de299
// input: apps/web/app/(main)/admin/edu/course/categories/page.tsx eb18083686775a292b4a7a0614a412d5ecb4d875d7c75e7c1c06bbf333c48a6a
// input: apps/web/app/(main)/admin/edu/course/chapters/page.tsx e0a90f52d3bbe2a995180e8f1ef33262ddedfdef909954831bbc5d79f51e34a6
// input: apps/web/app/(main)/admin/edu/course/page.tsx 8eb00cb64d86de658053e8056302a2826171a525a8408801c78d77a6573d7f60
// input: apps/web/app/(main)/admin/edu/course/pay/page.tsx 42dd889cf598ee51d0df875bd0034896caf3070a673b8b25eb5b0dcbd125ceef
// input: apps/web/app/(main)/admin/edu/course/platform-log/page.tsx 164a9092de1253d9e60380e04e6d80d3fa8bcbb25c6dd00eaa2b700407375a00
// input: apps/web/app/(main)/admin/edu/course/trash/page.tsx a780972839f67406a98f65686b3762b191fd9bab2701fb7a04df3c16b595a51d
// input: apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx 8eb838510c5c89f600db1889f1bd7f4b13c30cfd1bbaef7e306162ff7fec645a
// input: apps/web/app/(main)/admin/edu/exam/categories/page.tsx 313315876f1ddde95951864eca1c72527924faa1bb08ed6c8875dfabe04fc8ce
// input: apps/web/app/(main)/admin/edu/exam/grades/page.tsx a2e653e95ebb9d18d89ea2544be0269e4d22f62b9c32d255bfa9936ea953ff6c
// input: apps/web/app/(main)/admin/edu/exam/page.tsx c38daaa7ccf3967109b3b01513b197447e3bd11cd234fec0f779d7b37d2a0abf
// input: apps/web/app/(main)/admin/edu/exam/papers-manual/page.tsx 13892b07c0355c81142d8c5a57d73764705f3a76c1e5213e3f07124cd030ac16
// input: apps/web/app/(main)/admin/edu/exam/papers-random/page.tsx 1ffb6dc6b9ed628c1cb2f3c3ee7bb41746e98c228ad357dacc86dd3ff31b84b8
// input: apps/web/app/(main)/admin/edu/exam/papers-template/page.tsx f76da0f4893ce28306071a9204381d26bddb275330fc978525a6adac11e7f1d1
// input: apps/web/app/(main)/admin/edu/exam/questions/[type]/page.tsx c884e2f293abb99991827f9e20c849b3ebe3cf3dc037306ec8f9a774b4692f4d
// input: apps/web/app/(main)/admin/edu/exam/questions/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/admin/edu/exam/ranking/page.tsx bf30a885388f387a5dcb3ab0418d71087a682f2d2419bd31acfa6398d4f30a3f
// input: apps/web/app/(main)/admin/edu/exam/records/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/admin/edu/finance/invoices/page.tsx 80cf6c963504b54c62dd49a41be83606b01e310a594833803d868cca4a6b43a4
// input: apps/web/app/(main)/admin/edu/finance/page.tsx 09501f26c47a66b775f54b65d3ada6aa4f83ce6ce0dbb24ff53311d2886363d4
// input: apps/web/app/(main)/admin/edu/finance/statistics/page.tsx b9e0d6fa3e4d09331700049e46d21e87f5c8f97ec43f8284f615e18064160f28
// input: apps/web/app/(main)/admin/edu/learn/community/page.tsx 8f69283508a89dbef06389e6f1158a8b847723b61ec32c229fc59c2a55ed7792
// input: apps/web/app/(main)/admin/edu/learn/homework/page.tsx df6c61e6126cdc9abbc180ff6f89c760c31726af5df1b8d861f096a3b5569468
// input: apps/web/app/(main)/admin/edu/learn/live/page.tsx d7c860b384cd8941f28ddcc5164da11516609620ab488065d2f95a86d20fe6bf
// input: apps/web/app/(main)/admin/edu/learn/maps/page.tsx 9b6389f735abe0496aba732e59ca713c2aee04439493d748627e883c766b4757
// input: apps/web/app/(main)/admin/edu/learn/materials/page.tsx 3ff717a2b6e95906907988d878270d8f8ce3a2577f291614371ca48539fb62f3
// input: apps/web/app/(main)/admin/edu/learn/page.tsx 23ef0974d5fdf57ad8eceaffd4ca2927bdd04113d0df0a3eae280254d8cbb26f
// input: apps/web/app/(main)/admin/edu/learn/plan/page.tsx 9381a847ddb69c530ca8fbf11c332c3f606c4064898e163b1bbd171df9b08ae7
// input: apps/web/app/(main)/admin/edu/learn/progress/page.tsx bb549319d452699fb26f0a67188652e6ab21fa1391d1002b5a061020a69abb22
// input: apps/web/app/(main)/admin/edu/learn/ranking/page.tsx 284a5940799677ece7c5977ccdb5211c952373d3f9ce8b64bfb21e786a4bcdc0
// input: apps/web/app/(main)/admin/edu/learn/recorded/page.tsx 34e8417a221943c570bc667528257d6a3611fc07afa1cc3f5ab36fca2916deab
// input: apps/web/app/(main)/admin/edu/learn/records/page.tsx 9d6523861dd0849ac0e516c66db39cc5bacaf0398e38913940fd771f6c0e0dfb
// input: apps/web/app/(main)/admin/edu/learn/remind/page.tsx a9cc34e252978d4a03e3521c10502e436c85e1b77e3aa92da75943e383e1a58c
// input: apps/web/app/(main)/admin/edu/learn/signup-batch/page.tsx 928a70c996eb6fe4331eb4bc0b611490487abf6c52b0068216a4152df22c1750
// input: apps/web/app/(main)/admin/edu/learn/signup-batchlesson/page.tsx a0630c9c3c05fe805a3711c20fe3ef8327d170f9be410ebeaf898afe9b4507e3
// input: apps/web/app/(main)/admin/edu/learn/topics/page.tsx 72d88656ba811ce2aef7b9fef3559a78d7b47661395b54cdb00b82f08f56581c
// input: apps/web/app/(main)/admin/edu/organization/page.tsx be74364f728b2c80c395288d6f1ca16a8abb433883dc7a21e3304e2a9f40ce1c
// input: apps/web/app/(main)/admin/edu/page.tsx 1f51278936084ca0f267ac74574b4a767d443067c58dc7388bc984cb5975be38
// input: apps/web/app/(main)/admin/edu/platform/page.tsx 3d3f63529436738ee2887543ed73d3f942377117bdd1cd758d7f0781184ab1ad
// input: apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx 6ecc131aa6325b92d5253b843e02eccdcb9e0a9bf9e7029bb6f38cf7aa72f47d
// input: apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx e9e17bdc224cde740901c1e2506c8e128d11ecb323a88e1d755dcefac846ee26
// input: apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx 052883602bf8aaf954bbac2a2d52fbd72493deeac4f5701b211f95bd0e7ae28e
// input: apps/web/app/(main)/admin/edu/reports/signup/page.tsx 68102c08fa7f993e9792f554468225df8d4724641558f854032aa5e6b3815a87
// input: apps/web/app/(main)/admin/edu/student/detail/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/admin/edu/student/levels/page.tsx 043b9fe04f96eb1a6b32747405aa099b91a51219230fb115476ec6eb39f61064
// input: apps/web/app/(main)/admin/edu/student/page.tsx f59e2a3167211629e30b5ad47ebc1217ccbe1ff72a9ed7e9f57ebc7862219ecd
// input: apps/web/app/(main)/admin/edu/teacher/detail/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/admin/edu/teacher/page.tsx df4b6f327fbd92f336eb5505368143247176769280265c522d33df606f0a3775
// input: apps/web/app/(main)/admin/edu/teacher/review/page.tsx 3a17b0072138dc696ab7fb14a8b331f46e756c36dbe4b4b67a0e1815c767d865
// input: apps/web/app/(main)/admin/edu/user-platform/page.tsx d5dad80262cda3bad4bb3bc1e85855e8f036b21efd625ac813a3aed68aa96438
// input: apps/web/app/(main)/admin/edu/zhs-identity/page.tsx 091a3ee220060207bc7b894e140516164c60f95cf07f8522c051c02cda064509
// input: apps/web/app/(main)/admin/error-dashboard/page.tsx 236e7b251c3595b0ff8d3f2248758c486c623d3174eef77316ae0863e54dae5d
// input: apps/web/app/(main)/admin/event-bus-monitor/page.tsx eae5eef72b78d73841f32c2d3c9c379a0cc5283538cb4a826d1eec36ec4b8e7d
// input: apps/web/app/(main)/admin/events/page.tsx dd9ad05951584c81de5e33469dd88917e9e0ecadf10e0a6a0782f920e3f53063
// input: apps/web/app/(main)/admin/exam-marking/page.tsx 720148ea845fd7a33255f9a508f125e854c1418326f7baf3a90a6b1ff4711d53
// input: apps/web/app/(main)/admin/exam/categories/page.tsx 67f756c11eadf9e8295ab9b778072c45eacfec90e46d447e3afbe498915ac173
// input: apps/web/app/(main)/admin/exam/page.tsx 3208e016c8cdf0616d9a9b091367f5e4303c208917280506e6326c3ab1e0d285
// input: apps/web/app/(main)/admin/exam/questions/page.tsx 8209d777718e7602beddfddf8621d0bc24e1d23f83a3e56d52144cc74a0ec2a0
// input: apps/web/app/(main)/admin/exam/records/page.tsx 8209d777718e7602beddfddf8621d0bc24e1d23f83a3e56d52144cc74a0ec2a0
// input: apps/web/app/(main)/admin/exchange-rates/page.tsx 858e0de2a9179649a1ef51e9eaa29819f584ed3ac13c84efd523bf6bed143029
// input: apps/web/app/(main)/admin/feedbacks/page.tsx 60b15fbf905ec916626260770ad93a2330a33f26aba7dd6414762fa61ea6e5ae
// input: apps/web/app/(main)/admin/fin-accounting/page.tsx 66c2b425c8ce3cf8c445a6db53ea332436ca15e11aea88de1abeb360da331b90
// input: apps/web/app/(main)/admin/finance-ai/page.tsx 723d21d23d4e4a210d7aa5b01a28556ddccadcd8bf3efc705a56ed3fbfb206c5
// input: apps/web/app/(main)/admin/gen-apps/reports/page.tsx c52fea617e10ca2b68888b4b25a1f5e35557ee770ffe1b0bc6e1152b1462ab86
// input: apps/web/app/(main)/admin/gen-ui/ai/page.tsx 0c863cde6610642e95a1009e111571d0b8c549fef2db87cb964205aa1d400a3f
// input: apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx 9c15621d33679e7baf02d68fb6765b6bb8d3db95d5936c1c14b6236c2a319333
// input: apps/web/app/(main)/admin/gen-ui/drift/page.tsx d5d48aba99124d876682d336449748101177778ca1a3807117f50fafb3d74635
// input: apps/web/app/(main)/admin/gen-ui/page.tsx 4a5f5fbedcae66a9ddf609c91b55c646b80b7e45c6ba63588d13b6328079e82f
// input: apps/web/app/(main)/admin/gen-ui/preview/page.tsx cc0aa744bcb3c08a1dd4648fba0b6461577840908c6828e0ffd621a308c14833
// input: apps/web/app/(main)/admin/gen/[specId]/page.tsx 26fce822dc733068ebdb4edffb1ac2b35be892c8f94324ffc80ff98d5a27401a
// input: apps/web/app/(main)/admin/github-app/page.tsx 1f286413a583d41a6d9cc65a211c17c48c5bb10965f54d698c4bd8e4b33820e5
// input: apps/web/app/(main)/admin/gray-release/page.tsx f78c9d540cbb4b29709afe37f7669211e3a00a3b58cc2f79dee5d1f578c6af0d
// input: apps/web/app/(main)/admin/help/page.tsx af76043f7d82d9eb91db008a3139599127cb789f8a3f813b3187afbc7542af40
// input: apps/web/app/(main)/admin/home-schema/page.tsx ee87a5b0f2012acf0dadb63c7c5bd3eb1f2d90a3c2803ddf25a00ef9d4f457e5
// input: apps/web/app/(main)/admin/hr-approval/page.tsx 2faa6ce6f0c9104525420593326a05b171bf743d57d7c7424d42040ac24e8b1f
// input: apps/web/app/(main)/admin/hr-attendance/page.tsx f71dcd06a533b83ffdb5611bb6a77836d794c3cbf67863421ee432d906cf4aa6
// input: apps/web/app/(main)/admin/hr-data/page.tsx fa6f7153c7a8f0b1d23dc7ce52b0ca197bc0dfa9d09254120d62f90ef3bce3fd
// input: apps/web/app/(main)/admin/hr-lifecycle/page.tsx b1a21869c48f3f170c066bfb5b14e305f37a54b074db9a02a21cb74e2fe2c511
// input: apps/web/app/(main)/admin/i18n-dashboard/compare/page.tsx 3d0100840386e663c591d61c2b285584062bdafcd650aea538e146de780294d7
// input: apps/web/app/(main)/admin/i18n-dashboard/missing/page.tsx 9f48b739a1bdaaa626cdb2c295a7edc9a3f7cc151f7686b217007387a10ae26a
// input: apps/web/app/(main)/admin/i18n-dashboard/page.tsx 433fe0989f329a7f82f3886636b8678f49829d0049aae8da27a5b8531eaf2389
// input: apps/web/app/(main)/admin/identity-proportion/page.tsx e524544aad60c35632d27fbe0018097e09fc24bde24a60993b03ad535baaa0f0
// input: apps/web/app/(main)/admin/im-channels/page.tsx abfa2fa5881c2e24cca823f5e201623bddef305e7d3a0bba12caf14a74aee6cd
// input: apps/web/app/(main)/admin/integrations/page.tsx 6417d5b9db1de70558cd0f361a521fac064dd84570b48210658b3c702c7f643b
// input: apps/web/app/(main)/admin/invoices/applications/page.tsx d6b95216dab17f6e3ff79051ccade40945676a16e9904a97cd7a2d3e608f9325
// input: apps/web/app/(main)/admin/invoices/page.tsx 0dba3dd134eada08881aa3e3ce148f73f3c875bee6f80a49a7944f263dad508d
// input: apps/web/app/(main)/admin/invoices/titles/page.tsx 0d2066dd1892830b46e568f69f376719b5564206e9ef507460d9f7e7ea2f303b
// input: apps/web/app/(main)/admin/knowledge-rag/page.tsx ef7736c2a9df3306c0cc37f65688b7f2d37e3e00cd9e9b2b58ab06239f7a4637
// input: apps/web/app/(main)/admin/learn/categories/page.tsx 6bff9ff62f9eef0fd388b46d5cc23c6b77f34a1014ca6ef7ee1b4a647bf3e9b7
// input: apps/web/app/(main)/admin/learn/chapters/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/admin/learn/page.tsx 5b01bce176a012c47d09eea90f685a390f9e20126d05d068c8d9f4f11fda167b
// input: apps/web/app/(main)/admin/learn/signups/page.tsx bdb97c748adcde6794ad328f3e7c57a4d237dc61c6e100eaf72f3c12c730c30e
// input: apps/web/app/(main)/admin/learn/topic/category/page.tsx 66fd1adba53b27d6756dcbd95c43d1176eecc78a192c61a7377ce61643886540
// input: apps/web/app/(main)/admin/live/categories/page.tsx 0028a54b5732da8930b5179db28464bb193a1bff4b2b4af786ea1babb0dd685b
// input: apps/web/app/(main)/admin/live/lecturers/page.tsx 7487d0eef1a1691b7146042775feddb2ea45fa27c873be239bb37d4d90f1417c
// input: apps/web/app/(main)/admin/live/page.tsx ba3b8eb9c8c1be681b560668f17a62de8eb1498dc065c061ffcc6d09dab1745c
// input: apps/web/app/(main)/admin/login-logs/page.tsx 19d9149c2db51d9f3fc096eb2d01c36558bf9f1152958acfd4ee32a0fb9bce9a
// input: apps/web/app/(main)/admin/logs/page.tsx a6e2aea1384eebd7792709741054ff59e159a8c62af744904357bed22767a72c
// input: apps/web/app/(main)/admin/lottery/page.tsx 97a262817e25119f0ef6db1eb81905bae9f187f6362928c4067c4ca5075f11f5
// input: apps/web/app/(main)/admin/member-groups/page.tsx c7a5268203db741bc5d320af42d20426b95244f682e1b7aadf0a64fb38b49316
// input: apps/web/app/(main)/admin/member/blacklist/page.tsx a10a1504b55e1957dbfa709381334dac2b6d4e49a024faf9c15f10f427d3b509
// input: apps/web/app/(main)/admin/member/companies/page.tsx dd29570f21f9fadfe620efa89bca1efbbda9f12431b3e039d4b02bbb38aad890
// input: apps/web/app/(main)/admin/member/company-types/page.tsx 8ac8a41cbb6a595e37524b132ba64fcacb2d19e00fc84c81ef1b45f51df0b8ee
// input: apps/web/app/(main)/admin/member/departments/page.tsx 50b389fba6150c2c0661cf34f108e12c7586ebf0efa551da26415610c76ad3d4
// input: apps/web/app/(main)/admin/member/logs/page.tsx e02f8ce5346fa67e1ac3815de2255dbf4b9dbd7516027218ad4ef88e0a6d9bb5
// input: apps/web/app/(main)/admin/member/permissions/page.tsx 9a1e0d4e817d049df8aaaddedc3debb160fb4c618e2cc85dd3ca4cd57ee0b6b7
// input: apps/web/app/(main)/admin/member/roles/page.tsx 67ffc0f130a3ec0a6a191a4bacadbb12b179e5f948dc87c4560604d8fcf9c789
// input: apps/web/app/(main)/admin/member/unaudited/page.tsx 23a6a969d2da32dd9ca0e209a055e15d3655108d440db7382eb10c9a7ccf7010
// input: apps/web/app/(main)/admin/member/users/page.tsx 2788a7d6bf438e850542dbba22038eb4f3b271aed645c01c212e5f57cecb2a61
// input: apps/web/app/(main)/admin/members/levels/page.tsx 96b6b88f7b3448f55a3af5ce3eb1a02fa26b92141d82f4d76dfa57e67ec0f905
// input: apps/web/app/(main)/admin/members/page.tsx 054f8eedf6f89d5e10004dce1a3a94fc93945074b8269aab101c73386742d721
// input: apps/web/app/(main)/admin/menu-permission/page.tsx 90409bee2d83da3a138aa07fb9fa6c6f36424847da0659c0a15a34e8110309f9
// input: apps/web/app/(main)/admin/menu/page.tsx c0600a6dc395db9d29d04b8bf5948575f03a6d014a769b8a8852f58e8de44406
// input: apps/web/app/(main)/admin/message-overview/page.tsx c1478717a5918090dcaa970f1ceaf4ef3393d21392ada01a051b022128f6fc6d
// input: apps/web/app/(main)/admin/message-templates/page.tsx 1c6507c62a43cca26f079b81a99acc8f3f14c49da78837a1e2164619ca69f956
// input: apps/web/app/(main)/admin/meta-learner/page.tsx 23f5b6b73554fa4374f2aa6e68fa6fe01dbc291474caae6d4feab3e1c15eef9d
// input: apps/web/app/(main)/admin/mobile-adapter/page.tsx 85002d7d709ae16d50ad6eae514fc2a2c805faeb2a63930aaf47c8ce5ad2d5c5
// input: apps/web/app/(main)/admin/model-pricing-console/page.tsx 314ef86237b3fc4ef8cbcf0cd05524779abdca87af4cb49301f16229d665d492
// input: apps/web/app/(main)/admin/model-pricing/page.tsx add0b630a4c0782b08997f90e055c3e2eab3cd6434a60e51e49aca4b08365847
// input: apps/web/app/(main)/admin/monitor/alerts/page.tsx bd2c97a4d7732e04d106db64af6e35be09d8d996c507b711ada31ae2cf1ba7f0
// input: apps/web/app/(main)/admin/monitor/dashboard/page.tsx 69c2309fa2396a4d0e61a9328c9b8296c0046459d5a28b7cccca1aff129bcd44
// input: apps/web/app/(main)/admin/monitor/funnel/page.tsx dce90c3c38525f04d049b60f1b207b5f86f2007aba9940795cc0ef3e3179e54e
// input: apps/web/app/(main)/admin/monitor/panels/page.tsx d2dac70bf3e1272aa0ba3479cd820d79678b2b9beaad6e30a7063671168ecabd
// input: apps/web/app/(main)/admin/monitor/wallboard/page.tsx ac9c7e5ea6a656c3c2564eb4073f1d811d6a9af5ab0062a580d8b652fd427a53
// input: apps/web/app/(main)/admin/monitoring-dashboard/page.tsx 46cde17a879a2c734bbea88313de004bf5ea76989159ff0e35f6220957ac670b
// input: apps/web/app/(main)/admin/news/categories/page.tsx 8286ca78dce210fbfb3a2c90622c30fe32d89e39eedf762e0df7b93dbbb2abd2
// input: apps/web/app/(main)/admin/news/page.tsx df1fdb86a7fcdeee890a2bc44966c6d891dfbabfa0b5c4295518410ecd31f997
// input: apps/web/app/(main)/admin/notification-channels/page.tsx 9ff6f27b75b7017036b7eaeecfd367f666e6dd390998b0f55de5505860b4aef5
// input: apps/web/app/(main)/admin/notification-dispatch/page.tsx 8b36d1400e753832abd36629dce4f193eb46ec5660e3393b16262ea4d4dc3d1d
// input: apps/web/app/(main)/admin/notification-logs/page.tsx 7a6659ada7a555ce06ca0f4918ab9b55081de5d2b00b74a762fc7f168c206591
// input: apps/web/app/(main)/admin/notification-preferences/page.tsx 32909f3e81c3b652ae078fd281a7a9e77c8aa1189e0bda3438810296187b0c6f
// input: apps/web/app/(main)/admin/oauth-apps/page.tsx b500ef9b5cd5a9655bf1eaeb2a9852d69f867da0657ba9d298aeb49c8bbf18e2
// input: apps/web/app/(main)/admin/oauth-audit-dashboard/page.tsx ceae463c5dde2076b3f213a51639fabae2a191928838aad5a3e320a4a202a991
// input: apps/web/app/(main)/admin/oauth/apps/page.tsx 6f63adee9a3c6f1d8c641a2a7a25d047f1fd1f126882741e27367c89131935a0
// input: apps/web/app/(main)/admin/oauth/audit/page.tsx 6050ed3ffd720be9ff7cb9cda7c79bd0e764139a5568c649ac2555cb7a2a2a11
// input: apps/web/app/(main)/admin/oauth/tokens/page.tsx f6f5e3af28b6e86897d139909563aa71f2d4b627844a845465cae946786e1600
// input: apps/web/app/(main)/admin/online-users/page.tsx 0d8691e9f208980ee4465476df6817dfe5e7b54e93354b11dfefdc9b3f46f3e8
// input: apps/web/app/(main)/admin/operlog/page.tsx 290e471866cd86b7774ff277813a19d9be0f44957832c19330e61b763c79d618
// input: apps/web/app/(main)/admin/orders/page.tsx 51fe64b6d52a776ba4612a3e493e50acc1114504a4fd0bace147f4254840658e
// input: apps/web/app/(main)/admin/org-governance/page.tsx 1bb5a2d69025f5b3a9aea54b6fba53ac88a995a2f0378726279f64449d24d8df
// input: apps/web/app/(main)/admin/oss-config/page.tsx d2b4d3aadbebfd892f8588b1ca2c6293f3f8917cbc2ae85568c7fb9c0fc23586
// input: apps/web/app/(main)/admin/oss/files/page.tsx 83f58f3064b371ab9aaf5d598a78396b9a91fc491b8c783b964835a97c5542b1
// input: apps/web/app/(main)/admin/oss/page.tsx 2489b5e653008320eacf1c02cf7f5a237fefefcdf72f3df9f5061f980ff3f069
// input: apps/web/app/(main)/admin/page.tsx f0242be82727a1c0f54d9138cfbffd10486d5a93d231310842572481b82b5c66
// input: apps/web/app/(main)/admin/performance-dashboard/page.tsx 202c4d60af35427c14c3aa4b8a89f120bd73b29e1db185cd40e02fa0430780f9
// input: apps/web/app/(main)/admin/permissions/page.tsx 90a6bbeb24bdc873c94593ce5f7015db4ae667dfcc5f14be0d13bd694d5ebb6d
// input: apps/web/app/(main)/admin/plugins-stats/page.tsx 0eee2965cae2994d1704d2beba4a1537b14949fdd46b4f18e8801e9100459ec5
// input: apps/web/app/(main)/admin/point/page.tsx a9ee8f67ecc9a84820a4063d14b80f8482bc19bd8d135947c2320c3a6f140bce
// input: apps/web/app/(main)/admin/point/records/page.tsx bd77558967f31502104ee951e6f8729b108b73b6328ed19d4e687721b515eb5f
// input: apps/web/app/(main)/admin/point/rules/page.tsx cd5e8a2e4e05c77d6bd2320347f045b69d8e994c9f8d03fd4e6b7ccea797f5b6
// input: apps/web/app/(main)/admin/points-mall/page.tsx 22b87d855cca24117929d77986b98cf2b116f45e33f787c5e3bdaab4ea95b604
// input: apps/web/app/(main)/admin/post/page.tsx 178e0d1ab8e6a43a70b1679c64e6d2485751974d51fe2a8f033ca42f582f54a0
// input: apps/web/app/(main)/admin/private-letters/page.tsx 77e25669d3247f548caae53b77086b883696e15bb8502c1145419865adb5f8a9
// input: apps/web/app/(main)/admin/product-identity/page.tsx 55a056e783587bdfa052e694744026960dce997aa538455b2dd4e0ab6577e244
// input: apps/web/app/(main)/admin/projects/page.tsx 14356b6397baac9950df858d6f235e8857273bae523b6f4895d70d474289e17d
// input: apps/web/app/(main)/admin/promotion-rule/page.tsx 43905bb150fefe02e4e6ce77237b9662282e916f1c9272ad3d787afe165f40ee
// input: apps/web/app/(main)/admin/providers-health/page.tsx 99542b3fecd3e7bb63e944246628ed810832bbaebd95d951afdd3bd0755d9ef6
// input: apps/web/app/(main)/admin/realname-audit/page.tsx 20a15ae67869d29d53fe5b6282ed6154d0e6ddb8c5318155e636ca4787598bb8
// input: apps/web/app/(main)/admin/recommendation-config/page.tsx b2e083ff039015f0b0cc5b43d1a1e9105fe1a5ea74f62073089dc8b32b13826e
// input: apps/web/app/(main)/admin/redis-monitor/page.tsx 3bac650a0de8de5a5f18234b2bad50329e7c52edd415f957c43d84dd85816058
// input: apps/web/app/(main)/admin/refund/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/admin/refund/page.tsx 815d782877d7bfbd5e76df404a5b958a7a972560ebd40b7fb021b892d8fe1d5f
// input: apps/web/app/(main)/admin/relay-param-ops/page.tsx dee66ad2133a996b5ef26496d7a2874abe94210a334f25f859a33fb493d417b0
// input: apps/web/app/(main)/admin/relay/account-pool/page.tsx 5714446269ae78a86e0f1e8fda54da8b456cb68ce2f7dde3cebb16ad9099ff8f
// input: apps/web/app/(main)/admin/relay/account-proxy/page.tsx 0c295de984987d337acc6f20a35f2468b848a226703f590ee5fd7e52e5603e8e
// input: apps/web/app/(main)/admin/relay/alert-rules/page.tsx 0b9abfb2be368f0912bf50a5510e4df69f9520898b85b0354f26e076f0684048
// input: apps/web/app/(main)/admin/relay/auth-sessions/page.tsx 2123a41b39fecd26ac661164f2e5840025d9f06e71f15fbae0a5b64ff75acfb4
// input: apps/web/app/(main)/admin/relay/capacity/page.tsx 350f69b0e4f31de8006969a42e2eb256ceb13160348b9d4a5d9e1121bc3d4e9c
// input: apps/web/app/(main)/admin/relay/channels/page.tsx 3d56d0fd73f3c449559f2c2c6b6a860e2b066eb9207cc626af7167fdde2a9587
// input: apps/web/app/(main)/admin/relay/data-management/page.tsx b4afa8c25d2f764e47045baa33c27ff458490f750577715b97368ab9bb2af9e5
// input: apps/web/app/(main)/admin/relay/discovery/page.tsx a22b1d484bac58a1c1d41041ef6f4da8acb6a5187eb6ad745dc34c2ee6bdfef2
// input: apps/web/app/(main)/admin/relay/enterprise/page.tsx 491da02223c8407f2241f0affe0f33c898f639787e243bfee5422d7cc651d853
// input: apps/web/app/(main)/admin/relay/error-rules/page.tsx d4c553716dd82c8c4f20071ee04dc8e39e663455150dd372bac77aecbadb4994
// input: apps/web/app/(main)/admin/relay/insights/page.tsx bd01026a17ee9ad985fee4efdbf99609439a101bce026780e1c4f0a90da5f6fc
// input: apps/web/app/(main)/admin/relay/key-pool/page.tsx ffc0865db35e6de2a8e8e5a8be0095bcbc7e31843aeebaed0b521d64af06fe1a
// input: apps/web/app/(main)/admin/relay/key-scheduling/page.tsx ed699c9eacd951ff56774b0fea146a8e184d0b5ae5f88f1f76c5cc2b8c905bb5
// input: apps/web/app/(main)/admin/relay/logs/page.tsx 4ebd8b90a05c444746f5ba69dd682e6557e60ba40eeb705452289b80cc88c7c1
// input: apps/web/app/(main)/admin/relay/models/page.tsx 35a84172032e90029aff7c666527e0482846213a1dbd6ab27469449ee4b3b84e
// input: apps/web/app/(main)/admin/relay/overview/page.tsx 7dbf336c86d13e230e8f43e1f51bbe8af40404d99244893a89a6abd5421dd5fe
// input: apps/web/app/(main)/admin/relay/page.tsx a9334db9496bdf21e9071d233f34a8b43010ebd6695711298b8414c3049fa160
// input: apps/web/app/(main)/admin/relay/peak-pricing/page.tsx 56c5cfd8a7edb4a4715e303a293991d3e12243c7b24dfbda61837827a4b0d83b
// input: apps/web/app/(main)/admin/relay/plugins/page.tsx 8c342176a045bb5049f04e813b81d41ca79d34df3bedaa248becab0570fecce0
// input: apps/web/app/(main)/admin/relay/prompt-audit/page.tsx 70699c6e933dd4555abdcf023133bb9d3a553f755c4f194beecbfbc8f3ae719b
// input: apps/web/app/(main)/admin/relay/tasks/page.tsx 08f754b4a17c0430e6c9c8a07c047e74d53921219deed074ad3e3e41442433e3
// input: apps/web/app/(main)/admin/relay/user-attributes/page.tsx 2c9db8e08423657679d5fabadb7e7ccaa6d0dd5ad3d0db8c63b27e0923226a03
// input: apps/web/app/(main)/admin/resource-product/page.tsx 24e90ad5b54dcc469dad633167a2f6395cfc3a14efa654d3bd0a2ad0fa3e0ee0
// input: apps/web/app/(main)/admin/resource-tag/page.tsx e4e167f127184ff7cf97c0fc56c535957316deb2db02909e204d143ce9a987e7
// input: apps/web/app/(main)/admin/resources/categories/page.tsx 8a21c62b11a4acd10baf5b037db24748bc3e0fa87879a2981d454ba1cf95e8d5
// input: apps/web/app/(main)/admin/resources/page.tsx 49db5d78715982cad813c0991b853c3cee30425469fe1d1066dbc05308ca5aca
// input: apps/web/app/(main)/admin/resources/product-categories/page.tsx a0dbeadbffaec68538dc74c09f1657d96757fa4777b75f6895a993e478e1d706
// input: apps/web/app/(main)/admin/resources/products/page.tsx 8d115269d95615e32f8963907a7d30fb13bf4a63fb44a761db0999966ed31342
// input: apps/web/app/(main)/admin/resources/tags/page.tsx 4ded4833fe583ce1c953ef07b44e7af0114e6cffb28ad3e38cdcbced71d1fa8b
// input: apps/web/app/(main)/admin/revenue-stat/page.tsx 0bb281ed80e4c6f34d2674d8a3b3770d3e9c9ee4420ed3b813ebd8d71265730a
// input: apps/web/app/(main)/admin/roles/auth-user/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/admin/roles/page.tsx 5db84a956b669408ebec181774a855ae7ff66519c91865695d07c8af4fa1ae1e
// input: apps/web/app/(main)/admin/roles/select-user/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/admin/saas/[slug]/backups/page.tsx 5b2feac9c216abee8beac288b92a053b687c268f15054f2496260c71954fb3d3
// input: apps/web/app/(main)/admin/saas/[slug]/page.tsx 5b2feac9c216abee8beac288b92a053b687c268f15054f2496260c71954fb3d3
// input: apps/web/app/(main)/admin/saas/certificates/page.tsx 2a837247c1b3348b55966aba28b41e59ebc38bb46ad8fbe4dbf52bbc883cb10b
// input: apps/web/app/(main)/admin/saas/metrics/page.tsx ea2abc409664bd8d88ec58a63a6e1976eea88f823a9e27833c7ad313eae3e6e0
// input: apps/web/app/(main)/admin/saas/page.tsx f73205d34b2fc7fbf6085173a7a2cbc5c817c79e011fbb8534486bb0ca75a9f3
// input: apps/web/app/(main)/admin/schedule/logs/page.tsx b057688a46a2be1ff53fc9acd26d0238c8be1820e9e6135fac9e956726531147
// input: apps/web/app/(main)/admin/schedule/page.tsx d02083a8a363bb28b61522dd06b5aaa95644b1858ed1b034d5c831c29ef41772
// input: apps/web/app/(main)/admin/search-hot-words/page.tsx 17a2122c0ea7e9cc1d2ba8503dde55a570a1062d06e6498a29eb3acdcb58fb3f
// input: apps/web/app/(main)/admin/security/anomalies/page.tsx 11ecf34c2e440758fe1be7c2c84a0c950226eba494cca39071df1ec640b8020d
// input: apps/web/app/(main)/admin/security/ip-reputation/page.tsx f845f05cc6835964df962973faee927feb59eb6b109121ab581353df26953475
// input: apps/web/app/(main)/admin/security/threat-dashboard/page.tsx a378785c983c2a3a1913c91e388c9efdcf8bbe6a1b12e4a29c94c3da04e0fc77
// input: apps/web/app/(main)/admin/sensitive-word/page.tsx 277053a57a2d00d27d08dd8b975b833bd9123067c05b9ee67c8535aec16f0026
// input: apps/web/app/(main)/admin/sensitive-words/page.tsx 6869fa96bec0629de5e4c14315943fc5a9ce8bd05ac15173f9cfb3c9f684e6fc
// input: apps/web/app/(main)/admin/shop/funds/page.tsx c88b32d13e1898140e6284bbde94e63c925a03e5f32dcde0652a4197ec77c6b3
// input: apps/web/app/(main)/admin/shop/payments/page.tsx 0694f2306df01b5041cb355f905d68f0d3e8939eea485f1256273253e794d4ae
// input: apps/web/app/(main)/admin/shop/products/page.tsx 2a113c591e617fe0a13da292bf380edc499db686312b263d68899a9a644546ca
// input: apps/web/app/(main)/admin/shop/withdrawals/page.tsx dda865d805ee50c2ee3cb0eb2d511d1eefa2cacfec8c9736b2e6759f6060eddc
// input: apps/web/app/(main)/admin/signin-rule/page.tsx d3943e2cfb45ac994de076374268ac02a78db03d5668aa1d632a71458b3eea5b
// input: apps/web/app/(main)/admin/skill-batch/page.tsx 8321a792a635bbcfa0141486632b19de27d721dee7f12c8190c6e65cf6756255
// input: apps/web/app/(main)/admin/skill-categories/page.tsx 00c4d179a07653dd5f675df4bdfed32cadabdd07aefd31da5adee1b5efae4154
// input: apps/web/app/(main)/admin/skill-market/page.tsx 2aef6ee376790b83ce81e78286a49da9b1df7549d583b48dc95425f8a4f2d981
// input: apps/web/app/(main)/admin/skill-stats/page.tsx 12f47de938ab2543db9c18de7094787f891c27700f7cde23bae940b3344f64c6
// input: apps/web/app/(main)/admin/skill-versions/page.tsx 6f4600a24159e6f46e98a3e383db29d0902e49872581d14d3515f870c0a04c23
// input: apps/web/app/(main)/admin/skills/page.tsx 304ad433c4ad542276ed743e08065fada6b1b47197e890e81fb7246078ada6f7
// input: apps/web/app/(main)/admin/sms-receive/page.tsx 71616ade9ef4bac8fbe91bc1011550a75e84da8add5b1493f4504e3870653543
// input: apps/web/app/(main)/admin/sms/operations/page.tsx a6fe29bff254b416e78bf4fd629a70436ec84097e82e9d71e9cd11fb4d20bd29
// input: apps/web/app/(main)/admin/sms/page.tsx ac33ffda760c9e1cf251fa82f89fba2bc1fecf89f09fca90e25a3933005a12ee
// input: apps/web/app/(main)/admin/statistics/page.tsx d8334da2801ee1b11b8cfc4beed299c88f4055f67b69f0eaac6e2742546e4c68
// input: apps/web/app/(main)/admin/system/login-logs/page.tsx 2fcfbc6bf9f4ffe7a8d01efe9296abcf76cc563b760d70deca07b3be4f7f05ee
// input: apps/web/app/(main)/admin/system/monitor/page.tsx b48005d1647e31b44606945c0031882f0661336fa4458744faa52104279db589
// input: apps/web/app/(main)/admin/system/operation-logs/page.tsx c075200d97083790e9a1730f260ba99fa6c52a43960daed476c5b1af3f4e424d
// input: apps/web/app/(main)/admin/system/tasks/log/page.tsx edfda0fe126162da33368c954975cc46daa4fe685f8752966e6238dff60cd2f1
// input: apps/web/app/(main)/admin/system/tasks/page.tsx f49f7d36d24e666d74f9ccd058f27df4855a41a60c456cb0b1eb855a9f86027e
// input: apps/web/app/(main)/admin/tags/page.tsx dfe4b871cdc1631a695c7f75543e8683cb6bb50ffe51d5499c2d7dd21804fa51
// input: apps/web/app/(main)/admin/task-developer/page.tsx 3e202dd3685e7508dc65d0ea54fd64f9468b0bf63af2e2a2c0d6461854e90e66
// input: apps/web/app/(main)/admin/tax/page.tsx 7b3af2e1984a594dc7572baa648ba389a85dad8057fbc8fe652be749f925e10f
// input: apps/web/app/(main)/admin/theme/assets/page.tsx 5630fe33a14fbf4f5bfe1ce384d745c69ed11439c5864859426ef3e6505b404f
// input: apps/web/app/(main)/admin/theme/colors/page.tsx 48ea0ce99f31b18f8a5c37cf857fcbcf345de2546fb1c5f035b26bcf0d2d5764
// input: apps/web/app/(main)/admin/theme/create/page.tsx 645b38c2dd3bdb5649e6a3a9add4340f0d825ef7e7ad6170f575ed6cefd0350a
// input: apps/web/app/(main)/admin/theme/dark-mode/page.tsx f8bcdd2d84e3c23f1602fb30c0bff0bec19db459cb6b5b83f86cb337bfd0dda2
// input: apps/web/app/(main)/admin/theme/edit/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/admin/theme/export/page.tsx adafeb7a13b784f0076ed770d4a5384937d42ea929f83957bb01ff7015dfa5bb
// input: apps/web/app/(main)/admin/theme/fonts/page.tsx f6718e72df5b51aeb44afdc100692c869b0ecbb46bacea29b5e7417190b03774
// input: apps/web/app/(main)/admin/theme/page.tsx d5e0771ba9ee31bb0bd315daa18b5a696ad83060798749fddee0cc7d6b6b693b
// input: apps/web/app/(main)/admin/theme/presets/page.tsx 4e51a1b86f9153c0646030a8fd6536db1d12178f99b836cb58a482701c9d3bed
// input: apps/web/app/(main)/admin/ticket-reply/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/admin/ticket/page.tsx bd69df55a595f129969fd5e9aa1c2f732acbd92ba602c41d8995840427c7871b
// input: apps/web/app/(main)/admin/tool/gen/page.tsx 3fbba275eddfbe50a6a1141d21e1241e3b9c1d9b00af332034fd14c2a5c491ae
// input: apps/web/app/(main)/admin/topup-config/page.tsx 6009fcf2c3b9e8ad90a67b8705c91aa3f19ba2714a06db7c4fc4fd570893192d
// input: apps/web/app/(main)/admin/unauthorized/page.tsx 3923a40f37ab295ee8fb350737ba1171bcd625d5567adf3ec2d86688e0b1cc51
// input: apps/web/app/(main)/admin/user-agent-audio/page.tsx 978018604d4df40db528ddf55c9997fd9291e3c6d7541fc18e42aad2c9f82d89
// input: apps/web/app/(main)/admin/user-agent-context/page.tsx 52478d937dd33e9c434506bbd1d8ff987cbdd20897d2b4e044c631da21659bc8
// input: apps/web/app/(main)/admin/user-agent-image/page.tsx 0082755e445d691dd51a583cfdaeff209d067a9f5251d45799b8763a76fdb487
// input: apps/web/app/(main)/admin/user-center/page.tsx b89545e8a90ac9944070a02af8f92fb3f48a00b7444d33737514aa2fb6633e47
// input: apps/web/app/(main)/admin/user-margin/page.tsx 2322ff9e48c45d2239e9151b585af0e5237bec5cd35ee653beec6540c29c1216
// input: apps/web/app/(main)/admin/user-stat/page.tsx 5f0159f3256418d4c582be421de8f7606aaaa20dbe2ecbfd15054bf0525cb0ab
// input: apps/web/app/(main)/admin/users/page.tsx 28217e799d06c39a22f5454c800c4397ef11ce2ed1849b26c6000eb43eb58300
// input: apps/web/app/(main)/admin/video-logs/page.tsx aec8549d5dde4929c7b2ad4f437d328429ede88b55b8eddd5e836ecf542c51cd
// input: apps/web/app/(main)/admin/visit-tracking/page.tsx c778df338a216a73e05f581c5ffae8d56cdb7b70011620f64442920893c22793
// input: apps/web/app/(main)/admin/visit-trend/page.tsx 3455cae507a347e036e7898454ff77d9fbc122d51256f519421450a853cbd881
// input: apps/web/app/(main)/admin/wallet/page.tsx 6e30bc4b3ce184c5f7343caca291abc35577c5e23cb29c932ab3a9a88b7d3e4f
// input: apps/web/app/(main)/admin/wechat-hub/page.tsx 705f31e814fd6275689cf9b1a4d208095417e8829be4213c2294a9ea89b0f8ec
// input: apps/web/app/(main)/admin/withdrawal/page.tsx 9b1d1f2cc989e4b0e5d8c5524a86704fdf31352662610d28607c3ff34ada23e9
// input: apps/web/app/(main)/admin/workflows/page.tsx 4d8c5ad7e2ada9ee990c182986bad751e306af1cac3ba775370238eb88772aed
// input: apps/web/app/(main)/admin/zhs-activity/page.tsx 033dcf0185b67a3b61408df3ef17a851cf29e9fbe15f2236f69f165c1abcb33b
// input: apps/web/app/(main)/admin/zhs-agent/page.tsx b8ec1b365b25ef0c5012e5d534f39728629b75dc1045572b83e85d28f6d2cfdc
// input: apps/web/app/(main)/admin/zhs-user/page.tsx 2fbecd56c30cd20465ac2bb128df3b535c7883f93b6101f3267eb9e9cf3823b7
// input: apps/web/app/(main)/agent-canvas/page.tsx 6b1a45c393f8ff273ca33b53ffdacb7b1ac0cd25f6ee743ce70f59596e5d834e
// input: apps/web/app/(main)/agent-kanban/page.tsx 90a73d2c2d3e58bf9c929a29af7705e26a45146ff95535349702a6644bd4d7be
// input: apps/web/app/(main)/agent-plan/page.tsx 841ec4451a7c864316cda71c5008505109e83b190282d8194c5b1c7c96c0b64b
// input: apps/web/app/(main)/agent-plan/progress/page.tsx 68bfc755fa1edb8ee6d8a85e3d3f72e0d79a04c98e57f407174171165f2c12d8
// input: apps/web/app/(main)/agent-runtime/page.tsx 48d5add575538af570c51b202150696ab3b875c82fd2c21238bb244820d87a70
// input: apps/web/app/(main)/agent-step-recorder/page.tsx 630f1c70624ab8c70e82431e330fc5551228ee2ba00e06605f8c1df5f1582eac
// input: apps/web/app/(main)/agent-teams/page.tsx f005bd27bbbe1ed928180eddc02d8be28310e6b20cb5c432ce42989874de22f9
// input: apps/web/app/(main)/agent-timeline/page.tsx 8873d90ee39ab249038c10c01d8769cf598dfd2e9043a4e32c38617f08f7f7c8
// input: apps/web/app/(main)/agent-workbench/page.tsx 43aa326f04090a5ab7e3416926fac42982775dcdc0883bc491c60612c273dc7e
// input: apps/web/app/(main)/agents/[id]/page.tsx 6ef1b0771e42fef7b7fca3d028979e206ed3eb9ba4ef0f48c2424a8d29a03674
// input: apps/web/app/(main)/agents/categories/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/agents/categories/page.tsx 09fdb9d30a797ad44fb945fffc3b487677484722693b92f44d23ae2b8905270f
// input: apps/web/app/(main)/agents/create/page.tsx c9eef8b1dea57da2ac3ce8461658599f380871c195aaae3ca65e5dd03c5de09d
// input: apps/web/app/(main)/agents/edit/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/agents/featured/page.tsx 430fe336538a328e803cfd8be0dd5cc8e2333b01e6386d4405d38f3ed30a5417
// input: apps/web/app/(main)/agents/my/page.tsx a23f77afbf291625031f1881ae9ac6848c1139bbcaf664981aeba8618ecdd09f
// input: apps/web/app/(main)/agents/page.tsx 71271eda105d11df0269687d37dc0264090ceab9b863802d5f014a253195515e
// input: apps/web/app/(main)/agents/stats/page.tsx 457487a4bb6c2a77b0601f2320bb54cb31565a4b29d4c06f7458db1bfcd8521e
// input: apps/web/app/(main)/agreement/[type]/page.tsx 162400cec635659803a5971a6545dbab95122f27755cc021d66618feab9490c6
// input: apps/web/app/(main)/agreement/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/ai-career/page.tsx 7de941fb23dc0924c778677d53c7cc9e6b3060f2f5da4a127d13348a6da88a6d
// input: apps/web/app/(main)/ai-generation/page.tsx 0f6ec2fb85e32f0f7dea0ef1c13304d0fa924997c5aa956968cb3c30902ba7e5
// input: apps/web/app/(main)/ai-generation/video-tasks/page.tsx 868a0c808be952fd9043defbc43b25414b5b408236b6f9909ded6881d8378a6f
// input: apps/web/app/(main)/ai-news/page.tsx 206314649b7a9b6d4a97f68a80ed1fa3c57dd1ae6d3b3fc764a2870081270b90
// input: apps/web/app/(main)/ai-skills/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/ai-skills/page.tsx 5c98428fd158d932ec0ee5240c1edebbd249dbd34402dbde2df140c0ff47a667
// input: apps/web/app/(main)/ai-world/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/ai-world/create/page.tsx 6381f410c4394eceaf4b0b1fb5c38e75a02add0982afbac4b0dc044a4c4ef0cf
// input: apps/web/app/(main)/ai-world/edit/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/ai-world/favorites/page.tsx bdd7e9332a0ae4aac983581dd69c77ebf2f866c58a6a259093cece888835ab5e
// input: apps/web/app/(main)/ai-world/history/page.tsx f9c9a8471e5c4dad1c4423f973892b56a36d2c693d850e6d39d8644f529be9a3
// input: apps/web/app/(main)/ai-world/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/ai-world/share/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/all/page.tsx 4e6d2d46dca9b016cbf018bfc2e12750c9a29a6d1f72669321617acb8693ddbb
// input: apps/web/app/(main)/announcements/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/announcements/page.tsx 65461591b6ae5f38c31af26cc7f9fe31b8e7f8d7ea43a069f03eec368e51fbba
// input: apps/web/app/(main)/api-test/page.tsx 4550ef74422a68bc5c8561d6b49b4a0e2d491c16e609ea19fb81fe63b4c16c7f
// input: apps/web/app/(main)/app-permissions/page.tsx 877a356c847bd537185d65f5c0c679425329bf84013a52a9edeef5f8b9f68505
// input: apps/web/app/(main)/app-square/authors/[userId]/page.tsx c75ade803823a8c696b477bfb72272594d12a8fb58b218ea590e6c8b8ff4d207
// input: apps/web/app/(main)/app-square/page.tsx b26ad41e966487cdef1b96c07e3cc8c007d28ee2feae9772039c24372daa773e
// input: apps/web/app/(main)/apps/[appId]/[[...pagePath]]/page.tsx 026f7c03c24beb34fd5e5f51f848ea4f609ebe7b1b7ceb1d7cf4b9e164b98769
// input: apps/web/app/(main)/apps/[appId]/data/[collectionKey]/page.tsx 2a04906ebd3673dd9867c8c8467f654d5fb1cb04821936746edafd7ee4135d7d
// input: apps/web/app/(main)/apps/[appId]/settings/page.tsx 14634133e1f74ab6ba78741150fe25560d0cf81588da1525a81c7218e301b967
// input: apps/web/app/(main)/apps/page.tsx 40ae8e242603827100813e087013aeade68fff73909c049cec97257487705296
// input: apps/web/app/(main)/article/page.tsx a9fe441372f1360798c8215e2b49440b92579f4c56b1c9bf22ddd3d009b54a47
// input: apps/web/app/(main)/articles/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/articles/edit/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/articles/hot/page.tsx 0a4740342ae5145e112dbb1a8783af3edee0698c8527f09e1d301d8e97ab32a9
// input: apps/web/app/(main)/articles/page.tsx bc0fcc578c7149bac039b48f2b9246770160a7328897bb8e1d3221d1fc73261a
// input: apps/web/app/(main)/artifacts/page.tsx e2b820c2a9dc98e260b611cdd5e14e9f8d5351703da65e302f483372fbbaf70e
// input: apps/web/app/(main)/ask/page.tsx 4e457be127748a220939e1bbc113facee99c6d79547531f02807a1d743fa44c6
// input: apps/web/app/(main)/asks/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/asks/edit/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/asks/edit/page.tsx bdd1a62aed138dcc076df4b120015829c4ec2ef66054b2fc9c6237653b7fe21e
// input: apps/web/app/(main)/asks/page.tsx df8da904792c4d69f38bb56d669f014f99192aa13c7a45d8904dc879ab8b267e
// input: apps/web/app/(main)/assets/page.tsx 263cc2e3558799d28ab2cbd8dbe7d43940a0e38845bb1f09e2c0568dc44b213b
// input: apps/web/app/(main)/automations/page.tsx 3c7b1a80e79f4f6bb8b03c68fb9087a8b153b223bf73a3138f3d910f37b8c1e4
// input: apps/web/app/(main)/available-channels/page.tsx 28bfd5b9cdd191533620e1a6c31d0b20a39298e5611edac046d46821e82f8142
// input: apps/web/app/(main)/bi-dashboard/page.tsx 109f8c2350dd53afa1f0074350bc2909a2eeca3a661b16badd9f485dd5ad5f59
// input: apps/web/app/(main)/blog/[slug]/page.tsx 678cfb9eb8340631d39e352c44885e22fe444c0f6418e45ff3e1efc80dc729fe
// input: apps/web/app/(main)/blog/page.tsx 2c7e2d8cdcb8bc6ed29b0d61b002856a5514df97b32fb054872c23f55acc3be0
// input: apps/web/app/(main)/boot-status/page.tsx fa3d4f2bed702980b88898a2732e1505d096e258e2c41bd4461afbf7b39b3a12
// input: apps/web/app/(main)/business-card/edit/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/business-card/favorites/page.tsx d836bd8977d5e0631b3c23bb542d501cc1978a78816b7bbb267b689376076871
// input: apps/web/app/(main)/business-card/page.tsx 40245cba3c94fccc38d7c7d4fb72716c03646bff169bbc0df12ab1cf359fc3d8
// input: apps/web/app/(main)/business-card/share/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/business-license/page.tsx 9aa8fa441a341a0127c05553825870f2d904e755136bc068b937acb34803a7ff
// input: apps/web/app/(main)/capabilities/page.tsx cc7dc221018d390a1ea66c9203fb984d2a78881b42b46593b7e4c93f3d06727d
// input: apps/web/app/(main)/capability-apps/[id]/page.tsx 7f949b7a8b369e264521f6ae14adcb1a4f4b3fe05ecaff3b2179e32a5e2ced67
// input: apps/web/app/(main)/capability-market/page.tsx 04a8f012178c71d4d4e5476d51022977704d3b0c11693370667be3223e3b4569
// input: apps/web/app/(main)/carte/page.tsx 3382deb31734fc8e736cb179ff4113b47bbc8c716beed0e566b128dd2aed71f5
// input: apps/web/app/(main)/certificate/[id]/page.tsx 086417b3250660ca45d9efbd8860c7eb58d70fcafa07f4484f417c6cb64d1a58
// input: apps/web/app/(main)/certificate/download/page.tsx b06af289814e7a6b3fe646cbfe2b72f0fd2336597ab68698cf9c4cc40e497b6b
// input: apps/web/app/(main)/certificate/page.tsx 94963e172cd78f15f50a375e5f97d7d04230259122b0f6bbba1e7321c8e21db9
// input: apps/web/app/(main)/certificate/verify/page.tsx 332206f60132e12a4741ab6b4337f4f7466feb7de5c614de60ed24b6434375d0
// input: apps/web/app/(main)/channel-status/page.tsx 3d56a7a31a5958391ef0ceccb5b161973240779a1cf7ba51d502aa0b5a97908f
// input: apps/web/app/(main)/chat/favorites/page.tsx c57b8563f040d54ba0fb068cc5f99ff00d03d61a2e489d83f55cf3b45dafff31
// input: apps/web/app/(main)/chat/history/page.tsx 2b2b89e677a9b87832f5e0f95d59465edf7ad5e38b4d2e9900e2e3bd6d655587
// input: apps/web/app/(main)/chat/page.tsx db75a3d09c545741ee48606c2ddc744ecdf9bf1ffe0c8d0f42a956d6e03a0a38
// input: apps/web/app/(main)/chat/settings/page.tsx 20f4a0c82c244624e8a57e0ba287fb2a5659477d12a69f41afbdd6a2baf6748e
// input: apps/web/app/(main)/chat/share/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/chat/templates/page.tsx 6ad19b28b946f807929227e69c188bd52e66455a3ce7e59e3012f03eb1fc041b
// input: apps/web/app/(main)/chat/workbench/page.tsx 44fade96a22aff77a76a5a244391b34dd25a43a641cc66947332401e83661954
// input: apps/web/app/(main)/checkin/page.tsx 8e1b3225ee5b1c6a7772a2033fb5adde5791d4bb159f915986e667c1577a4189
// input: apps/web/app/(main)/circles/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/circles/page.tsx 22aa140f3c9ba7b5d9625e1f151e5105e6eff9c104621e3c7a37f9316d78d5b7
// input: apps/web/app/(main)/circles/post/page.tsx 2f497681921787aa9ff678181a775a1b3eca2ec13d718918c6405d464c3445c4
// input: apps/web/app/(main)/cloud-agent/page.tsx fb64fb63391e07129fbfc5340500463747c622a33f571e2c867a14cd54587f55
// input: apps/web/app/(main)/cloud-run/page.tsx 3e6ced74d8dc33016503c9ac5a79ba10a37bc3c990af2b0f469ca2528415e544
// input: apps/web/app/(main)/comments/page.tsx 43c869361db14f4b61bf6153542cb6da3acc2292fbd34d65e0fa2510debb9b69
// input: apps/web/app/(main)/commission/plan/page.tsx 7b1e394b600731cf7a2a823bf81ff535217ca061a785b1f8ea17e521ae0e1e90
// input: apps/web/app/(main)/community/page.tsx 93b6b70cc9c46ffdcdd7fcdd30213b20ccb52c9e5536d312cccc228fb3e2a433
// input: apps/web/app/(main)/compare/ihui-vs-autogen/page.tsx 6e4662d0d8f94dab7c9c1ffeb76f316dfbfd1ba6a992daa7d696e3d8204ad20c
// input: apps/web/app/(main)/compare/ihui-vs-bolt-new/page.tsx c824f5073aae5d1c25dd98ecc4b70a13d41141366e1b23187f7f4068d08c9bfa
// input: apps/web/app/(main)/compare/ihui-vs-claude-code/page.tsx 5c774ad3b441d49511a7806a74941f883ab36ce18e0afefdc2ee148511252049
// input: apps/web/app/(main)/compare/ihui-vs-copilot-studio/page.tsx 55e13cb6a3e59cd08de8fafea5d6af2314011304e756f4830aad1d75b7d11e73
// input: apps/web/app/(main)/compare/ihui-vs-crewai/page.tsx 5e62352cad5d0bd062ee4c22c7fd63c3b039718c12793e44eaf052e3fb500206
// input: apps/web/app/(main)/compare/ihui-vs-cursor/page.tsx 2735d7c7bde34112fa4567bb3649230088bc285c11bc2a7787a94d0f948f2a80
// input: apps/web/app/(main)/compare/ihui-vs-deepseek-platform/page.tsx d2e8c4292ebe006d80ad3f726d4b479ceeefc4d7a3d7a0cb48e9dd82de16a62e
// input: apps/web/app/(main)/compare/ihui-vs-devin/page.tsx 39d2f800cf732592a4f53927b1ce24d4eace918fd48ed8485158b8b9ac1c6719
// input: apps/web/app/(main)/compare/ihui-vs-dify/page.tsx a8b4d35dacd4d23ee198d13e0e516535188e4a411a5acd597eedbdfc6cf46c1c
// input: apps/web/app/(main)/compare/ihui-vs-doubao/page.tsx 51733aca024fb50dc89dd83f187ce533040546c3a33a5214591c653e9199d2e7
// input: apps/web/app/(main)/compare/ihui-vs-ernie/page.tsx 3fe0c6a60057bd74cf53d8f16fc4d29ad3b7083c03dc63c6dc20ac0456078f07
// input: apps/web/app/(main)/compare/ihui-vs-fastgpt/page.tsx 0d34d39a49d51d237dcf82aae857b355fcbb7a02a21c99b191d343380ce6028a
// input: apps/web/app/(main)/compare/ihui-vs-flowise/page.tsx 0c3366e8668bdea127030529f7aea6007066a2a7998b5a2c906f9133273280aa
// input: apps/web/app/(main)/compare/ihui-vs-github-copilot/page.tsx 56200fd81fc776af1b55d182b54c16091156933928d1fea5a3d253f91392536a
// input: apps/web/app/(main)/compare/ihui-vs-kimi-platform/page.tsx 5a28bf17ba8ff316938eb99569e9ddb15b6485f5b4927340212b92c311f913f9
// input: apps/web/app/(main)/compare/ihui-vs-langchain/page.tsx 1344d47cdf58cb2b01e273cd245823feba987554ae28f82eb22ef54b2a6ea1fa
// input: apps/web/app/(main)/compare/ihui-vs-llamaindex/page.tsx 91ede2cf33599c8def4ccc7b5d3aa428dd6d381b97b037ecf1ba748c98661cf0
// input: apps/web/app/(main)/compare/ihui-vs-lovable/page.tsx 132de67640d60cc39e5adbd3f5a92c90209f5348bbc2bdee011cafeecbf53abc
// input: apps/web/app/(main)/compare/ihui-vs-make/page.tsx 42047cd2beab72e2d562df82d501e6fbdd032516156f24b897b143e4264e47d1
// input: apps/web/app/(main)/compare/ihui-vs-manus/page.tsx 2c7c81d037210202a40066b83a2fa6c5f83211686b992c09519e0cc0a18cc00e
// input: apps/web/app/(main)/compare/ihui-vs-minimax/page.tsx 911cff24d1bfbbdddf9e2967f6b1edb155692aa1472bcbe39009fc3ff9683bcf
// input: apps/web/app/(main)/compare/ihui-vs-n8n/page.tsx 89362537e4301b91ed7a0d48887a2d986fc7332c95488ca920eaa49a4bc537af
// input: apps/web/app/(main)/compare/ihui-vs-openai-agent/page.tsx 8e29dd42508724e63337b297329e04408249e85e730f38d295490de1b96acd81
// input: apps/web/app/(main)/compare/ihui-vs-qwen-platform/page.tsx 1ca5623adff3d595ed1ee58d012f6fad139d8af79fca93a650966ac882eab002
// input: apps/web/app/(main)/compare/ihui-vs-relevance-ai/page.tsx 2b4e4e742260997a4f8c34cc86446f879eba2316356f5529ffe8b3a8180dfe26
// input: apps/web/app/(main)/compare/ihui-vs-replit-agent/page.tsx cf8c12476e79e399f8e6e076ac9e2da366a68ab01ae0fcbbb720837a70fc8439
// input: apps/web/app/(main)/compare/ihui-vs-spark/page.tsx 61f3025e17579d6dd112e2430c36ec4e288f4c4e8c92ee9a99e288cbb00cb827
// input: apps/web/app/(main)/compare/ihui-vs-stack-ai/page.tsx 7edeae56730dc619de74f964b2cd5b5011fcf3872c8f3b390bfab27c42e4394d
// input: apps/web/app/(main)/compare/ihui-vs-typebot/page.tsx cddda2ba6e37353cc1cb47f7bc467a1d1d6b62aa55f4c5f920d0e637eaf04bae
// input: apps/web/app/(main)/compare/ihui-vs-v0-dev/page.tsx 9441ab154076835f05ebe797dac0e96d875b30aa3a800bd60800a0d4815f911f
// input: apps/web/app/(main)/compare/ihui-vs-voiceflow/page.tsx 3bbd4e42589f1c1f627fa83afdc57bf5b95c6b2efec5b6d85026a89c8099c45c
// input: apps/web/app/(main)/compare/ihui-vs-windsurf/page.tsx c57139b88e114264a4517ab0a01f15c8cf444b8bc2a6647694d7e2a40e187779
// input: apps/web/app/(main)/compare/ihui-vs-wordware/page.tsx 4bbce2716220115d936c6efdef7d9ba63d18419302482628213be83c9e3f8c9a
// input: apps/web/app/(main)/compare/ihui-vs-zapier-ai/page.tsx 623f95556f91ac6c1a2eae7e27468699e27e954a903614a70c41a042f9aa3d3d
// input: apps/web/app/(main)/compare/ihui-vs-zhipu/page.tsx 923c4308a97c2d519b977f88a3dd9deeb9ba6865baba21e01a2a7a0da88e79ed
// input: apps/web/app/(main)/compare/page.tsx fa7f72e303604050ac21642ec6236ba323b35074968c8255e906003f48bed958
// input: apps/web/app/(main)/computer-use/page.tsx 10b6878e9c02667cfeec4a5c597b2dc2b1dba02bb1850516f7a64e258f25436e
// input: apps/web/app/(main)/connectors/page.tsx da7968ea6c4e5b41f3d2a159bd633065d5b3b04ceb878730b154d61105de6fed
// input: apps/web/app/(main)/contact/page.tsx 140a78f089160f9e82528ed6982f5c9393c21cf720c5443bd8dde35a09709913
// input: apps/web/app/(main)/context-compaction/page.tsx b24afcf826f7a5f60777af7e13b30612fa6a8fb85c997bd1300b9707e47e6e4a
// input: apps/web/app/(main)/context/compression/page.tsx 6832d21e73bbf3ee2fd95e7b9297d23bf5135b610cc520e91d3a854c976d9abc
// input: apps/web/app/(main)/context/mentions/page.tsx d7a475431de1d071c6706285d394a64191bd11ee6c7e33080f576ffd1aaeb930
// input: apps/web/app/(main)/context/page.tsx 0466806c38b8a6dffd6ddbad1d66487b05edfdcc89cc819f7048d532539d4999
// input: apps/web/app/(main)/context/visualization/page.tsx d6e22a7fe69fa33bec7c42e9cacf6d138784e0d7013d0acd5135d8526e7d2be2
// input: apps/web/app/(main)/cost-dashboard/page.tsx 788f397ea64f5f48aa6443bd8399dd6a70d72957bd812d3b65776689c1804d47
// input: apps/web/app/(main)/dashboard/page.tsx 91a0f8e9b2849e31af4db321676bf566276af660e7c101aef97da1a9c65f5293
// input: apps/web/app/(main)/deep-research/page.tsx 1b4d08373b6a9e89150de0bf89cd97e696d95b34d13a3da8f0187e86c8c773fc
// input: apps/web/app/(main)/design-system/page.tsx 0d7c7f268b27ad72021ea5355834950378e2098d0cc7d99b76e0f81e054d12d9
// input: apps/web/app/(main)/design/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/developer/api-docs/page.tsx efeefb956b933c64508eb37cee79f5040e29b0c2a0696e265c2d43b127060d6b
// input: apps/web/app/(main)/developer/billing/page.tsx bc67788a1c8f689bef8e78cf34313dee276f8eebaa64425fa7497356cba24506
// input: apps/web/app/(main)/developer/capabilities/page.tsx 3ac10124483224a26a2e38fbe266aa36cea720aba00b9d861d78eca4b85e3388
// input: apps/web/app/(main)/developer/conversations/page.tsx 67664317245dc4e07c734cdc1cbbdc0d092faa2d276d5262878cea7a47a5f5b7
// input: apps/web/app/(main)/developer/enterprise/page.tsx 02021f8c71b0f1c5bad457b407aef93e0f291d1b95f7283683873f569f30c419
// input: apps/web/app/(main)/developer/error-codes/page.tsx f0a7214df5f2b2a2c4f4c61c56670731b69ec4cb1a5f824d214cf39e96dfaba9
// input: apps/web/app/(main)/developer/ide/page.tsx c46ab23913c987ada5c2c5af7c0382c410997b3570423ef9411b7006948f1fcd
// input: apps/web/app/(main)/developer/keys/page.tsx ac555dc93ef8aa84cbc9335df4e0abf939816c3aa44d2c9729eebcd9bfd4788b
// input: apps/web/app/(main)/developer/limits/page.tsx 0a83c04778858142a682610cb0074f267f8c1147ba568ea29d560c2e2637334d
// input: apps/web/app/(main)/developer/logs/page.tsx 8f807405f2f0ef5451294f3029e48602c0d66e352fb4ad0f931cea73d037b25c
// input: apps/web/app/(main)/developer/notifications/page.tsx 8df161a86650db3334a12f92daa2f9c0ae6928f36da953299b70fd95628faa42
// input: apps/web/app/(main)/developer/page.tsx 6f9b2632834c6a1cbc8882dcac8aa0fc0f62a119cd08071df5b88abe25275f41
// input: apps/web/app/(main)/developer/pricing/page.tsx 4bdd6463f9576196d3cd45a030183c44590da5b754f3157ee95c23fc3a64fcac
// input: apps/web/app/(main)/developer/relay/benefits/page.tsx f0490912e2498a6859b4205bf1262560b49223eb04e52e5485988bae7eb8bf16
// input: apps/web/app/(main)/developer/relay/keys/page.tsx f4766d5dea35e387e3d8944c71a3efa9fdded1eaacb5cabd98bdef1bbcb60094
// input: apps/web/app/(main)/developer/relay/page.tsx 6f03ded5435217fd15bf7e017cafa8c0ba9f4e2c67c58fd92a4452c03f881a6e
// input: apps/web/app/(main)/developer/relay/subscriptions/page.tsx 68e4cf227c818cd50a32d3b5ba58851863dcf4345ed424cb060fe76843dc04f4
// input: apps/web/app/(main)/developer/relay/usage/page.tsx 20b03a95a70f9ede988f5913db230aa0c972e82ddceede767723cb7ec9ae605c
// input: apps/web/app/(main)/developer/sandbox/page.tsx 87767b43abc1594be32149fabb6a250c0e9f2bedca56b03f5a187d654157680b
// input: apps/web/app/(main)/developer/settings/page.tsx 20b9828a680392fa8dd17561df61be888995181d95b3ab0e0e407f86c7182fc1
// input: apps/web/app/(main)/developer/subscription/page.tsx 782bb5db125fcfefa09ca740969b62dc086ea73dfb7825ab5c0b8054bcaf423f
// input: apps/web/app/(main)/developer/team/page.tsx be84e2e49102e8adba757a2244e69d796308241f10de7d5038a6aa521c93503e
// input: apps/web/app/(main)/developer/versions/page.tsx 395fe47e860ede66d4dbd93003a363594a15f88316606d5a4b207227877ae4a9
// input: apps/web/app/(main)/developer/webhooks/page.tsx 1853168b25b0c55bdf6ebff446888911ef720ad5f36d0a37a9927e679df3cc4a
// input: apps/web/app/(main)/developers/page.tsx d147cc672ed98b45f6430c2fe1af61db7bc1cb3341c2b7111d98b356714e010f
// input: apps/web/app/(main)/distribution/commission/page.tsx d48dde3ccf57ed1a7c7f24bbfd53c728039b56b78753fb95c790f281e8230ffb
// input: apps/web/app/(main)/distribution/company/page.tsx 3e1242af9e733cb2a832fa3542335b15ea9683dffc3fbc76d2250b5cdbb40bcb
// input: apps/web/app/(main)/distribution/orders/page.tsx 66c335c775c965f26462955ced1400099230cb857bf82739f96158f9db964472
// input: apps/web/app/(main)/distribution/page.tsx b7132e35456369d725ff3769562cfe44c7ad976593a3772c13c4180229a0bdb2
// input: apps/web/app/(main)/distribution/referrer/page.tsx 087c6922c5323b73c06dc61bed5cbcbcc4c70faf053c3ef86eb4c157c93c03b2
// input: apps/web/app/(main)/distribution/team/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/distribution/team/page.tsx a881d929f4ece235871f9409705aebb857c28860e41aa9fa32f2b1fa9b0bcb43
// input: apps/web/app/(main)/distribution/token/page.tsx 0ed444674ed78ff574dedddc0d6d824adaeb1141dc80d69ffcbb6e48124f77a4
// input: apps/web/app/(main)/distribution/withdraw/page.tsx e14caa3882aa711c60c00372d79e83539b08b9d4609ca5efe9a81170f78d1949
// input: apps/web/app/(main)/distribution/withdraw/records/page.tsx f0c43f82d03ead958241f805e052f8f868f8b124679b3a128bb1113a6d067853
// input: apps/web/app/(main)/docs/[slug]/page.tsx 1d96ab9c6f7620b9642d34cce130d2fe07cfc3238b74e43ad551e0943e5a2317
// input: apps/web/app/(main)/docs/agent/page.tsx 780cd57e5418f76debb954b8907d62fed1c34a3ade1c99f7a7bad67f0998ba02
// input: apps/web/app/(main)/docs/api/page.tsx 2d065332521e4bcf1590542ea749b2f1aa59db16669cd13b090c74ff2a19d860
// input: apps/web/app/(main)/docs/manual/account/page.tsx af3a57b035f852cd26f12c2a5a61ee283572c42ea5aa1638eb063a8a05cf3f88
// input: apps/web/app/(main)/docs/manual/agent/page.tsx 8d6d8e0396400737f0593ed99e468b1a0686501fc30225589e73607f7af0636f
// input: apps/web/app/(main)/docs/manual/ai-chat/page.tsx 7243f13b5d6ddf7c3d49f02e5c899c6343efecde709a103260f12ae1f0e80076
// input: apps/web/app/(main)/docs/manual/billing/page.tsx 1428b89954ef8fc96695be39a57e52aa3c959529bccb794a442db787d3d65d77
// input: apps/web/app/(main)/docs/manual/faq/page.tsx 2b8f157845a2b663cd71d69542e3c54bfd5326cf009119f08df0e1faf1846eaf
// input: apps/web/app/(main)/docs/manual/getting-started/page.tsx e09eabb1b3f3e3d6cab628ad93c9d0204d2d3358982f3b152eaf57b6d52c5cbd
// input: apps/web/app/(main)/docs/manual/knowledge-base/page.tsx 5c25dae7d3be51c7c68d73886526b9874869a3ffa595a6fce79965a83ece0287
// input: apps/web/app/(main)/docs/manual/page.tsx cd7b61d839d661b41de5cae661781776c1388290ba210eb27d90fed8482ec4a1
// input: apps/web/app/(main)/docs/mcp/page.tsx df39199267fec4d5e98ac91cbf0245fb0ff6b19eaed390517148d6a65a6fdf7e
// input: apps/web/app/(main)/docs/models/page.tsx 5f0c620eeeacab8ca0e124e95d1b88ef57cc762cb5e30fcfe77df8bc4c97cd35
// input: apps/web/app/(main)/docs/page.tsx 8d0a09f928eb0ee8eb69304b2d492247624adc8f7227b8154134a873ac9557eb
// input: apps/web/app/(main)/docs/quickstart/page.tsx 3ad41b15f15fd588f03123f7b432a3fa3b531d033766fc2202b8b9bddf4249b7
// input: apps/web/app/(main)/docs/rag/page.tsx 41c91d7112507d950ac8df5b90d661447e2497cc68e9bb9981840d9808eb29a2
// input: apps/web/app/(main)/docs/self-host/page.tsx bcf46d5779c27552603b03af3bae28fe0942b3f26ba0b5f1fecfcb090212919a
// input: apps/web/app/(main)/docs/team/page.tsx 269aba2e393dccc70988e97ccebd1808f8164ff7d1fbda5322838796cc270e93
// input: apps/web/app/(main)/docs/workflow/page.tsx 49f0acd3ddaa1b6117fcbe717124d9d36258819e54a8c1164181b49268e6a2cc
// input: apps/web/app/(main)/domains/admin/page.tsx 46e0004b2cce428262577fea3f1f492307b6ec5365726862351e642df8289cc6
// input: apps/web/app/(main)/domains/ai/page.tsx 4418d6c812391eb6d2c24a467066545bfcbbee8e8053fb19a6e0435a67ec0eae
// input: apps/web/app/(main)/domains/content/page.tsx b12df6cbeb52e41dec7f41a925bcfa959da732a1f6312a2b8e1ec81e3d92fb0a
// input: apps/web/app/(main)/domains/developer/page.tsx d80513d37f5bfb0f301d1929cbddafddcbaf6b0fd327b51cab24d4d9616555fb
// input: apps/web/app/(main)/domains/edu/page.tsx 2dd4d05ef26c98f0c3865ade07aed70f09c426b585216a854aa6facefbd35dbf
// input: apps/web/app/(main)/domains/hr/page.tsx ed4d0d3e85a4ea14a0d9361d357fc8a124f1e8425cd5d071866d35fa39c138fd
// input: apps/web/app/(main)/domains/personal/page.tsx 16d7c735b4335597993d2d028a42905107702183defa3b4727ea39990bb8bb58
// input: apps/web/app/(main)/domains/trade/page.tsx fd6ea4e487dd27fd1e7ec070fde4134bee3263d11ab91897f9e41dc95ef96cc7
// input: apps/web/app/(main)/download/[platform]/page.tsx 125b6c409cecac773b62362a3ceca687c5efe3e5c1e552cec6692eb40cbcc2da
// input: apps/web/app/(main)/download/page.tsx e263e7a4c2698510dde67237e857540ef7e5bcb408c4b3a53011465fe1319579
// input: apps/web/app/(main)/drama/page.tsx 360c3f2f8fa59ff840b00c15dfc670947274268be64551d1448e421463cbe416
// input: apps/web/app/(main)/earnings/page.tsx 6232b4450d81c273b013661613ed17dc80be6446384df094d3e0b2263baf3e51
// input: apps/web/app/(main)/ecosystem/connectors/[key]/page.tsx 3460222a372256f2db16da7955f20440ac12e6423e45a5ecf3a3edf545e57e43
// input: apps/web/app/(main)/ecosystem/expert-packs/[slug]/page.tsx d979bb5662b934080e223a45072ced0969a9d7be3e3a84ed7efc212184dcc5d0
// input: apps/web/app/(main)/ecosystem/expert-packs/page.tsx 7aef5a2cbf0d2ffd895240cf0be2fe576ee31b63bb32ddd22e6fe77762663115
// input: apps/web/app/(main)/ecosystem/page.tsx 07cdabc8d4f6e4e0d6157128509483f7deb98c6e3316b808cd5ef9b3571f26cc
// input: apps/web/app/(main)/edu-ai/aigc-tools/page.tsx 152daa549b6619f17aed11aff6c0aea62e95f3aa111767295f930941bb087dc7
// input: apps/web/app/(main)/edu-ai/certification/page.tsx 94e78e3e0eb3086af0a737a9598fb6572cf5709e5568a5a454ab0bbc58d6763e
// input: apps/web/app/(main)/edu-ai/courses/page.tsx a01dda85075558623bc498a63d712e3cb5ec94555d0b874dcd10be1c84966dba
// input: apps/web/app/(main)/edu-ai/map/page.tsx 97ce4d042fa744f943ca9e6e57c3f1a73e8b1b9ce39e04d2128a5beec3cacdef
// input: apps/web/app/(main)/edu-ai/marking/page.tsx 4689bb1374d107c7604245f5ede2fcf3d3467c1bb369a683542793200d20ce91
// input: apps/web/app/(main)/edu-ai/outbound/page.tsx 06cb8eb650ff4cf2e59e9b91918eaa60acdbef27213af5efe1757dc1d396faa1
// input: apps/web/app/(main)/edu-ai/page.tsx 74673bcc1b00745df072cbca3dd7bbacf3dd591b57e1fd8c408b15af58beb03b
// input: apps/web/app/(main)/edu-ai/policy/page.tsx f33b0daaf4645d385e44bb5d9274d0086f0741e84b602c802247424a76865707
// input: apps/web/app/(main)/edu-ai/tbox/page.tsx bcb64e51c3ddd4728990367532854d7546e4e20b387dde02018aaad1f7ec9b15
// input: apps/web/app/(main)/edu-ai/video-compose/page.tsx 5f9cb42aaf0e39a21c9aecdbd7c6ec604a2bb2b1d89f5e7d6e39d70a445c39e0
// input: apps/web/app/(main)/edu-ai/voice/page.tsx 6611e60c8711b117f3ece456430ca7f67ff556bc49be8622cb37d684cd52b069
// input: apps/web/app/(main)/edu-points/page.tsx 84eede0a2f7a0d060a63e64cb012c378ef41a56771d425b170e53598b2f90496
// input: apps/web/app/(main)/edu/attendance/page.tsx 6a97ed10bddb5030e6efebe5e66a7608c1a5de6d7818297fa67c362e1856f0f0
// input: apps/web/app/(main)/edu/certificates/[id]/page.tsx 28ce361348cdbd4f6eb8fa626c14775f57cb291524b0a4a42ba018eb0c6e6380
// input: apps/web/app/(main)/edu/certificates/page.tsx 509d3345e2119910dab9a33662b96691f21de7170812bcc9e7c341dca11484d3
// input: apps/web/app/(main)/edu/courses/[id]/learn/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/edu/courses/[id]/page.tsx 26df7b5086f6b874647c3b3e5e0694daf264361e23d59f3acb562d5d319eff64
// input: apps/web/app/(main)/edu/courses/page.tsx 858eb7b2ea410f15fef1a59758a418705f530dc8da76f482463047d6e8c3bc83
// input: apps/web/app/(main)/edu/dashboard/page.tsx 0c1e706d70ce3b1050f99705f420ce9f4161ec0b9a898c269cb1c8445dba4cbc
// input: apps/web/app/(main)/edu/edu-management/attendance/page.tsx 99068ff0ce9c436dab925986cf381a520ffd96338bf109deef72aca13e6878ba
// input: apps/web/app/(main)/edu/edu-management/enrollment/page.tsx 0f75b21717a379b9883903fc3f7128927ee35d3c68876819214674a1adcd8b5a
// input: apps/web/app/(main)/edu/edu-management/finance/page.tsx 810ef9cdf922128ec9e72dc995e280616e2055b37861eee225fd087a8ad771c1
// input: apps/web/app/(main)/edu/edu-management/grades/page.tsx 77991ea158f8402f59541780d81d6cd19e592af9976263205a1bfc6701d1d485
// input: apps/web/app/(main)/edu/edu-management/grades/trend/[studentId]/page.tsx 12f6dea41788849724d2ebfd78b7cfdfa0e68d61b3aaddb837b024a1a0275cee
// input: apps/web/app/(main)/edu/edu-management/history/page.tsx dc19886f8ebed8e3b1ba3e94e3a5a5d30a79e7e3095466aa72118d6dddeb1a35
// input: apps/web/app/(main)/edu/edu-management/homework/page.tsx c9ea502a6d3f6b96923762f4d782d534fdfa2c2dd118d1f5ab0abd610409dd6e
// input: apps/web/app/(main)/edu/edu-management/meal/page.tsx 15e9cac87b1c0cf0db263b235fab0cb3cabcd353d7b1896a50b93ab95e76f374
// input: apps/web/app/(main)/edu/edu-management/procurement/page.tsx aa3b0fc228fe57b2d2701d054dee16a1a2fb51bd4a7b0d61427a5634e1a7d608
// input: apps/web/app/(main)/edu/edu-management/schedule/page.tsx 71fce5b7dc3a59ac8ee4e6db8db115afcb4ff60503236e50d0a24e316873e611
// input: apps/web/app/(main)/edu/edu-management/scheduling/page.tsx 08243c5c137f7f0986cdcc9bfe2a253092890216bf66051c6fa59e69f66f5511
// input: apps/web/app/(main)/edu/edu-management/study-plan/page.tsx e77acbc04d6629ae86a77c239890c3d2389357b815f26204e2b95cba0b1d2723
// input: apps/web/app/(main)/edu/exam/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/edu/exam/[id]/result/page.tsx c03836138b4af8adab3685dcf27c8bfa50502bb3f199968d782b91974ecbee29
// input: apps/web/app/(main)/edu/exam/page.tsx 7c8ec1e7f5b64fdb879621171953ff4a936ab380d3148862abb58e7b206e9c6c
// input: apps/web/app/(main)/edu/notes/page.tsx 4544a0d2be5abbb8c656c03ac694536d4aadd05e1659441fd70ac8d7e9b3a416
// input: apps/web/app/(main)/edu/page.tsx a10efc1d9dff6aa928a91dfda199673ccde638b506c9324bb76d2a87d2f346d9
// input: apps/web/app/(main)/edu/parent/bind/page.tsx 444212f112e10992c736e801dbfdc4533f5fb5c45b727b8892d4ad56475d1bb9
// input: apps/web/app/(main)/edu/parent/children/[childId]/attendance/page.tsx 014f4a43054fa8ed30a33d5e2fe61b02ab61ac5b3eb0c528907d78a1744ed73b
// input: apps/web/app/(main)/edu/parent/children/[childId]/courses/page.tsx 014f4a43054fa8ed30a33d5e2fe61b02ab61ac5b3eb0c528907d78a1744ed73b
// input: apps/web/app/(main)/edu/parent/children/[childId]/grades/page.tsx 014f4a43054fa8ed30a33d5e2fe61b02ab61ac5b3eb0c528907d78a1744ed73b
// input: apps/web/app/(main)/edu/parent/children/[childId]/meals/page.tsx 014f4a43054fa8ed30a33d5e2fe61b02ab61ac5b3eb0c528907d78a1744ed73b
// input: apps/web/app/(main)/edu/parent/children/[childId]/study-plans/page.tsx 014f4a43054fa8ed30a33d5e2fe61b02ab61ac5b3eb0c528907d78a1744ed73b
// input: apps/web/app/(main)/edu/parent/page.tsx 3bf9566bcdcc70b10aadd158c60b5c7835e6898841f56f2150446953a546a0a4
// input: apps/web/app/(main)/edu/progress/page.tsx c61db70e5122362769920f02e6e10f978722a2beac401ed122fc1454c4a0d1ee
// input: apps/web/app/(main)/edu/qa/page.tsx 42cfe28d8048ce0dda85b63f3d25c0f63bfffea0f6982da9a37a52bf4e911c93
// input: apps/web/app/(main)/edu/schedule/page.tsx 066fc19454425800db890f23b651b172efbe76518b654b514df6b63b06b5b2d2
// input: apps/web/app/(main)/edu/shop/page.tsx f4bc022dbf9de5ee2ac4fe0ee6873527677eb24dcdbb1f5dfa2ae04e298786ef
// input: apps/web/app/(main)/en/use-cases/ai-design/page.tsx 95924764738e7260aee50a568ec450fc62c8f8ddfe3e44da38f0d2b561899ebe
// input: apps/web/app/(main)/en/use-cases/ai-edu/page.tsx 5345a47c661ea1921335e1562850a7bcab27f3ff5ae50009fc3a0b6a3eb0f4b6
// input: apps/web/app/(main)/en/use-cases/ai-marketing/page.tsx a5528065d82a76b3e7d293dc391ade1791cd9dbc5509672044d360a96f2e60f4
// input: apps/web/app/(main)/en/use-cases/ai-research/page.tsx beb6705c2fbf666190b7efffdcfbddd56c3fbac90b9cd15c4d6e26b2c90a0ddf
// input: apps/web/app/(main)/en/use-cases/ai-translation/page.tsx 2da15f58cbbfff3c84ca1777916203865b7fa512844802674596a5c550304933
// input: apps/web/app/(main)/enterprise/inquiry/page.tsx c697baad8947586e67c065c4ec17e7d6463b59f61eede425b57f8256b00efe93
// input: apps/web/app/(main)/enterprise/page.tsx 0ad51da88ab3033d089599f773ddc3b5c45d4cbc3782c95633da6a4d7736c413
// input: apps/web/app/(main)/exam/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/exam/[id]/result/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/exam/page.tsx 8546b9c275eb38885c0c0d104289d237d08219cbfc788303f9df6f38f6007a42
// input: apps/web/app/(main)/exam/wrong-questions/page.tsx 16ea32ca0f4473a8519aa0b0935ca5d8b5f8f6828a5253c50f2c29df07054bed
// input: apps/web/app/(main)/faq/page.tsx c8bf475720a32d6a9d674afc999152730410e67950cdd793c5d4fb12185afe5f
// input: apps/web/app/(main)/favorites/page.tsx 38c6b72c441a1ee745f9dcbe486ff591de0f188b3c29e6af0abcdd8390d6bf22
// input: apps/web/app/(main)/feature-center/agents/page.tsx 790aae5c235915a556beef0246785dc66c5508c3c66cf1fb2d1633d034fd34c3
// input: apps/web/app/(main)/feature-center/apis/page.tsx 51d7084c73f5aa9be9c154732ad609fab4af6fa961d1ebe8fcb7f4a4a1a81b72
// input: apps/web/app/(main)/feature-center/documents/page.tsx c366382fdd3bf95edadb6f0a40364a27b1d1f9803e460e38876816da4822392c
// input: apps/web/app/(main)/feature-center/models/page.tsx 41c0bc2a2bfdff7d66d43fafc2965610ab174c99ce69e0866d1b8dd588bab37a
// input: apps/web/app/(main)/feature-center/page.tsx 52c7ba772465841ff825cdb0d1804ec0ad9ba99d82f4aab7f56f6e521a5b650b
// input: apps/web/app/(main)/feature-center/sdks/page.tsx 5ec04c36f797128204b151af324cdb4d96213727f5f55654c2e304ce029f0a7d
// input: apps/web/app/(main)/feedback/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/feedback/page.tsx f4bdb2c8dd3fac1d9ed630a513d4bf69bc8382b6bb376a5d906920401fbfd73e
// input: apps/web/app/(main)/figma-import/page.tsx f1f819dfabca614690f474a5f8ac49bc9bf3b1c9443d5ad54c5c323ff39ef1a7
// input: apps/web/app/(main)/finance-ai/page.tsx 0e5376d8150506893f805b49b63adcc7d774935abc77f510dc9a8b398c838a88
// input: apps/web/app/(main)/following/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/forge/page.tsx cd531dc3aa64d7bb2f9166611489a0e1209816900122fd61fb16faa3c5199697
// input: apps/web/app/(main)/free-ai/page.tsx b852505235d4709fd975a1dc9b2b572dc48c0d886400bbb34d5457f523bbe18c
// input: apps/web/app/(main)/fund-data/page.tsx 35d163ad7d78d25900cc96bb02cad25b77e9e00bd765099bce095f8b320607bf
// input: apps/web/app/(main)/groups/page.tsx 03a7cce02395bdad9a54c832bde97906e8b2dd82dffde9d4f013a3138b48ffc7
// input: apps/web/app/(main)/help/[slug]/page.tsx 5b2feac9c216abee8beac288b92a053b687c268f15054f2496260c71954fb3d3
// input: apps/web/app/(main)/help/page.tsx 7af59d3d5be5877ed8bf90134be9c3b426af459e0f65db1cdaa6029d12a63349
// input: apps/web/app/(main)/home/page.tsx 3dae1e32ee78716415a36b36f98f178a19a42158b80149599ebc830f36521466
// input: apps/web/app/(main)/hooks/page.tsx 357c1432467da1d34e150dfd54f3ef51ddd47dee66a22f03ab57a48cc6e8460c
// input: apps/web/app/(main)/hr/my-attendance/page.tsx 96d078a6d8c08411a1aa5edab7778cdba39f4b4c0445706e9c1b50d5285f1b64
// input: apps/web/app/(main)/hr/my-expense/page.tsx 68b4d0eef0f2b79204cfbd6b8fb47902dcc9d5d1f78f8fd0266c84830c24341a
// input: apps/web/app/(main)/hr/my-leave/page.tsx eb8f984b0e1c99f718cc6a9b2ac601853441e3004800bc93a0b3f4d5b9944ce8
// input: apps/web/app/(main)/hr/my-payroll/page.tsx eaed7f55ed6d143fe484ba6c75bf1d291ea0c74c42ff21ff3c0635e0b7eeecbc
// input: apps/web/app/(main)/hr/my-perf/page.tsx 134edb4a7f58736c2f84af410aaa84c19b762c9787563f81fd7a695f4fca3dfd
// input: apps/web/app/(main)/hr/my-training/page.tsx 099fec64043fd8da67bb061cd6d4d2ac4d55b05dd2505f0bd7426f2715930392
// input: apps/web/app/(main)/image-gen/favorites/page.tsx bea3172fd8dca8b232949235fac41c9f4789cf9dcff015c2f7f12e8ffe0aad7b
// input: apps/web/app/(main)/image-gen/gallery/page.tsx 6ced1fa412745cd23a03a52b4506ae9418330ca714700fa24d7395ebba57cd87
// input: apps/web/app/(main)/image-gen/history/page.tsx 25fa75387289101b65f1b1c70ebb3b7c066f999746eefe8369a5c1682cad0937
// input: apps/web/app/(main)/image-gen/page.tsx 357386b2e46e254d030972079bb7ac3a65b44ef38e5a42909165e315b9d1c3bf
// input: apps/web/app/(main)/image-gen/templates/page.tsx dd16a7a7d036a0d204672e82940fc5bb220f1a6af72e2413855d4367afbd114d
// input: apps/web/app/(main)/invitations/page.tsx f815550addb810c474ffa7155de4059bcff81c624327d0f0d0b761974e175ded
// input: apps/web/app/(main)/invoices/page.tsx c4773e9b56ae896ddf39301419d6e6a07adf92f524027834723b3d4c3e1e5751
// input: apps/web/app/(main)/ja/use-cases/ai-design/page.tsx 7eb8848a8bc77e387a4a2b57834f95780b247d55e447f0580e9c8c069ca62763
// input: apps/web/app/(main)/ja/use-cases/ai-edu/page.tsx c5ffb23782651ac3d8a01ca559bf8bd2ea10d5dca8c7fa97a4d0cc2e5e9116ed
// input: apps/web/app/(main)/ja/use-cases/ai-marketing/page.tsx fd42d42c2303c11b0ab55f724d877935c7f4694065780871903908d4510db2b3
// input: apps/web/app/(main)/ja/use-cases/ai-research/page.tsx 66d852f1e1058a405080fbe94ee885c624e7b339639db05b282f9c15456d7dee
// input: apps/web/app/(main)/ja/use-cases/ai-translation/page.tsx f1b8e7fafabf4041d9f4440bf162229362bde2c685d6a31d7cc823a8e23837cf
// input: apps/web/app/(main)/knowledge-base/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/knowledge-base/edit/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/knowledge-base/edit/page.tsx d6436376c908466b58f355ce1bb2ad63937c59d42680ba049f869c2155b64ee3
// input: apps/web/app/(main)/knowledge-base/page.tsx 629446890078e47be021015dcafa7551df82d13f0406e3dc7cacf87691480fb4
// input: apps/web/app/(main)/knowledge-base/search/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/knowledge-cards/page.tsx d633ac8d9d73ea35a1eea50f37b4a6401bcf373b777f03b2b3eb41bbf8923d09
// input: apps/web/app/(main)/knowledge-graph/page.tsx 64b77bbda2840816997d43044f82f1021a84467e520684a60993db50a309bf6d
// input: apps/web/app/(main)/knowledge-planet/page.tsx c55535eddc6617b5aa39583e1ec9177f095f911829b0e3a4c3f0b5cfa7644518
// input: apps/web/app/(main)/knowledge-rag/[id]/chunks/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/knowledge-rag/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/knowledge-rag/manage/page.tsx 4f009868a770a1c4235aa4bf89376fa9681dea89eecf913b59eda8f44f8f9b0c
// input: apps/web/app/(main)/knowledge-rag/page.tsx e1a246008b61b1d41974ce44d64a5ed073134489dd8a07340ae62dfd809e6907
// input: apps/web/app/(main)/knowledge/page.tsx 7901411730722152b461fbee1be3d8a553eb72cc335349f01d9091399f02fde0
// input: apps/web/app/(main)/ko/use-cases/ai-design/page.tsx e741f31a7732291315b92314e91090177d95fd9f6f72e149e8568a212e81f447
// input: apps/web/app/(main)/ko/use-cases/ai-edu/page.tsx b2149d008fa02498ec5df33a25fe3ee3fc656e6387a8e5041667e0e1a6773192
// input: apps/web/app/(main)/ko/use-cases/ai-marketing/page.tsx 5cdb7d4584c07fdeee8adee3f6dfc0d2d95bc51ee6ea8f0a3a06bd06fe6d47a3
// input: apps/web/app/(main)/ko/use-cases/ai-research/page.tsx ef17bb15ebd14c984e80e9b3ba06b9268828833af7f2efd3fe39db8471ef2951
// input: apps/web/app/(main)/ko/use-cases/ai-translation/page.tsx 702992184a4053d24fe344fd8b1d6fea95efdd5e92b6797fb863a267ec83245c
// input: apps/web/app/(main)/learn/[id]/homework/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/learn/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/learn/[id]/rate/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/learn/buyconfirm/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/learn/map/page.tsx d8540aec9789711dca76fda4b5cbd5a74f87bc5105a6dd64dc51d3824256e3f9
// input: apps/web/app/(main)/learn/page.tsx 50d26f8a30516382aa08afc47c2b60b54b5959eb26d2947e749483f639d8f1ef
// input: apps/web/app/(main)/learn/payment/confirm/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/learn/review/page.tsx 86f64b46f9e57a5941f6eb1ea74e70ccbfe90cd2227f41715d7e2ad2b7303cfb
// input: apps/web/app/(main)/learn/topic/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/learn/topic/page.tsx 5390c52d661309c67c430fd447aa5b377e0420dd7f3ea4cc75f73bd6d27597a5
// input: apps/web/app/(main)/lecturers/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/lecturers/page.tsx 971feff0b025e178ec844d27ee425d1ee81066be7c560e0400ceedffc177e87f
// input: apps/web/app/(main)/legal/service-specific-terms/page.tsx 76ed1b815130cc8f0c64a1903eba75538f3bc1c44f73cc63394f67da2878e428
// input: apps/web/app/(main)/legal/supported-regions/page.tsx 4b7206b7c95f60a9d9392f03cfd959b701f4062898cc2dbd1d7416880fe4d698
// input: apps/web/app/(main)/legal/terms/page.tsx 41031509f9584b39a0406c384ef3c1fa88a559dd273934d271f9a52bb32be5b9
// input: apps/web/app/(main)/legal/usage-policy/page.tsx ee34106742f55fb92f073ac7cbdbc771301370d6e45667ea3ab6e67e8a44fda8
// input: apps/web/app/(main)/letters/page.tsx 77af9a9a4325b5f1a9b0b25dea7d5712043eac83ac359085f3268e43f983b567
// input: apps/web/app/(main)/live/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/live/[id]/play/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/live/host/page.tsx 2796c1e52277d155e049f3f372f99f8e8d4fdc4b1b799cd141c77bad517e2b81
// input: apps/web/app/(main)/live/page.tsx 4ea6724ea279e0d8ad3bde74e75e76f543b09db571bda298f0840cd2237ed1db
// input: apps/web/app/(main)/master/agents/page.tsx 713df9460200316b93884d0abfbfbe53d8f6273bfcc9869ece3a2e68636f7a19
// input: apps/web/app/(main)/master/approvals/page.tsx c1752ad34ce3f3c0437fa5d46e5cf72fa081c20f3bdd1208d70f7c14547a50fb
// input: apps/web/app/(main)/master/page.tsx da051aa2b2a936a938dde7b445bb9012861c8900273c0fc1272df8f4dd8a1f65
// input: apps/web/app/(main)/master/tasks/page.tsx 23b3269f02c92fd1b6e6b0b1e97b80be4f6f3bd191df388970e6f2b42d22c716
// input: apps/web/app/(main)/mcp-projects/page.tsx f95d247bc8a8dff42db6e955cac2f6841bd2365265a1f945f9cec4d40dd35486
// input: apps/web/app/(main)/mcp-store/page.tsx 974f4fe868a72e1fb7c4abcfb21392a853eb26e01c350ddcc9d1300f7826bb3e
// input: apps/web/app/(main)/media-tasks/page.tsx 44ed0f532b2a4d739f9364cbda3ea6475f07bdd066add49d4306ebe604084473
// input: apps/web/app/(main)/member/addresses/page.tsx e546cd6fdab20613139689965f5b9678c5be19c724a553f45e60b23fc6563fe0
// input: apps/web/app/(main)/member/benefits/page.tsx 15e29105c0deffd80ba71a6b0e5d6cd41590c07cb0a52b4b59839acbf741e1dd
// input: apps/web/app/(main)/member/coupons/page.tsx cc60d4b09f1e969bdd5ceb8a95d5cca6c5ba97a5917639c071acdbf3d66a07cd
// input: apps/web/app/(main)/member/dashboard/page.tsx 743626147c2facd6397966b00d4797b9a48a301112f4a1162885ee28fd015119
// input: apps/web/app/(main)/member/exam/record/page.tsx 5a89215175d728055118202d1e4e3b5987c92677a43bdac2e6d7f2293ead7ef9
// input: apps/web/app/(main)/member/exam/sign-up/page.tsx 472969b0e7a314b856ee1a8a964edfcd096b9149ab9d6da925338089650cad81
// input: apps/web/app/(main)/member/favorites/page.tsx a8433feb0bf6023af0aad97cd285db9afecf81a11393b50cff72b84d65f93701
// input: apps/web/app/(main)/member/feedback/page.tsx 8804e346b4bbf175affa1fff8f675e3cd0380073c64fe273235eb2878b98496c
// input: apps/web/app/(main)/member/help/page.tsx da1106c99031abd0a4b2ba66084066ddd9a559902efb76b4aa0bd53b1c559f51
// input: apps/web/app/(main)/member/history/page.tsx 3436d98184b2684f9b73b808620ab31e744784137914737f8e7338027ae7a32b
// input: apps/web/app/(main)/member/page.tsx d29853dcfcb7b25eeb539db0b82196e62163d912b985f99a6d636460de76934f
// input: apps/web/app/(main)/member/settings/page.tsx 5eca40ce5670244b74bdb610e2bf7e6ace5711d24995490804646c298603d249
// input: apps/web/app/(main)/member/subscription/page.tsx 627c0ab441868906b57688c75cda6e218b3b51eb8d8cf2fcef843b21ba29f2c6
// input: apps/web/app/(main)/members/page.tsx d899fcf4eae996b7d423ef40a215806881b6d15bf6bdd957ce89d0487da14667
// input: apps/web/app/(main)/memory-manager/page.tsx f7e9304e6fb366ac4bae1aa23443d2e1c097f5bfcaf36dbbe3dd45d62f1e746a
// input: apps/web/app/(main)/memory/[id]/page.tsx 6ef1b0771e42fef7b7fca3d028979e206ed3eb9ba4ef0f48c2424a8d29a03674
// input: apps/web/app/(main)/memory/new/page.tsx c096ab67ca232b5f8d701999883bf221f69497e62cca82b4af5cf2113fcd74ac
// input: apps/web/app/(main)/memory/page.tsx b82b1a81e310e5020bffc5d51b399106f740c414c9b794352433f29fbed67a7a
// input: apps/web/app/(main)/memory/scope/[scope]/page.tsx 0dc4547d2614ef4689d5d2d3d807f6c9c4d9ec37f838cfc1dac592f0eeb572a1
// input: apps/web/app/(main)/messages/[type]/page.tsx 162400cec635659803a5971a6545dbab95122f27755cc021d66618feab9490c6
// input: apps/web/app/(main)/messages/page.tsx 41895db4b1512d5c961a0dab55cd68455710e261a9b4462ea84061a392199d65
// input: apps/web/app/(main)/mobile-dashboard/page.tsx 1e931d8331a9191b92a612d5197b5fb2875e1397fd147af391f40944e2c58944
// input: apps/web/app/(main)/models-pricing/page.tsx 0eb7e7b789575c18264fccfdd45ae95048e5cff04de91e4c59a79920ae45a285
// input: apps/web/app/(main)/models/api-docs/page.tsx 2ed6f9abe4204ac856a3d4dee7c1eb3b403f554a217bc34f792b6c798db56473
// input: apps/web/app/(main)/models/billing/page.tsx e7ffb40d013e4839ee0d70307de57c7722e5bcb8153e0fb505f3d1261aa6eaf2
// input: apps/web/app/(main)/models/channels/page.tsx bca5bc09a73d8ee0a7249928bfe2538a08de4b472369511e15507d9c11e4ddfc
// input: apps/web/app/(main)/models/chats/page.tsx bb8e654967879c7a440cc71089dc8d0c841ec284d1918093e408a1ff2b020600
// input: apps/web/app/(main)/models/contact/page.tsx d7364b9c369b80668d9c752bb269ec1ea0f72b4f6c880a60d15d88294e955c42
// input: apps/web/app/(main)/models/eval/page.tsx 94b287b7e01e5c1ca1a4bf1db43664a4323b59b3866f83ea41ca29586526a331
// input: apps/web/app/(main)/models/groups/page.tsx 4cb08ea6bd6c55d86ab177314ac1dced583805ceff1980d2b0c8c11e6b4640b9
// input: apps/web/app/(main)/models/keys/page.tsx cc190a97436eed51fe68f046f1c0b004fe28c2bc2fcf9f10c3befb5430f95c27
// input: apps/web/app/(main)/models/logs/page.tsx 5f4630f3d5cdb871adaff7df199788e0b7d1086f7e3175b3b43ccdf033d5258d
// input: apps/web/app/(main)/models/openclaw/page.tsx d6f2ea6e4d99d600bab80753f66269fcb1bb2bd55dca446cfdefce47a7d37807
// input: apps/web/app/(main)/models/overview/page.tsx dfa8d4864a1453f9a90727db5a7d7b806230ca90422d8263d9bc99776ed58160
// input: apps/web/app/(main)/models/page.tsx 9bd25946ee33bf061d97740ab4b3bc3531e8f66b2641a225de668ece8aa3d84d
// input: apps/web/app/(main)/models/prompts/page.tsx bd1ebd355c491793ba2201afe6e4b85d9683ed915a5a193a7425d07c8faf20e2
// input: apps/web/app/(main)/models/redeem/page.tsx 27b5b7f456d13e21d694911bbee3fb97dde50203e6b65405ebeaa7daf58ab423
// input: apps/web/app/(main)/models/referral/page.tsx d00184f86c79aa6eeaae95e13246d245756bc666894ae54a9fd5b6bc550f986f
// input: apps/web/app/(main)/models/skills/page.tsx 317f8be1afca3175a40c97b1a2d6a24245bc5e67796f28654d1b6d8a58fe411e
// input: apps/web/app/(main)/models/trajectory/page.tsx d5d72a3836609c3bc0957cbb5112917363e25c4ac3f619734c650b1368102e7c
// input: apps/web/app/(main)/models/usage/page.tsx eb68edaf5971aa0ce74fb507af5a3e5f0adf443317491e7331b65eb4bd99544c
// input: apps/web/app/(main)/models/users/page.tsx a91c8643e28d81d37bc2875c758227db741cbe6803a041330fd8d06b6d1fc1f2
// input: apps/web/app/(main)/n8n-agents/page.tsx 0e0c872edf1aecf52b518b339e773971248d7aa34ffea5a57a89edaf4c0e7b7c
// input: apps/web/app/(main)/news/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/news/category/[id]/page.tsx 443233f6119681f02c8e85d37a65878aacc6e3df32f4090890a9df903723f0b0
// input: apps/web/app/(main)/news/page.tsx 62a3ef7ebb4038d3207a84beda1cd42b4067b87e9a12afc4704ea936b74a7900
// input: apps/web/app/(main)/newsletter/page.tsx e1528f67169d05db3a3b9b792c450e9f3a90ebee317efa9a56e3895db4c11484
// input: apps/web/app/(main)/notifications/page.tsx 7a0d87140f805ebecf88cf67c7d3c0827e0599f9b0824dd390a2bf3425edc819
// input: apps/web/app/(main)/oauth/authorize/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/oauth/my-authorized/page.tsx 50ad95fa39d3df3ad488fed88e57012ce5f718b874541671dace83df1fd0cf7e
// input: apps/web/app/(main)/oauth/platform/page.tsx 314668696dddd333c54f9188544961b4ad8d40c0249aefaa9a6602b1ec0fb601
// input: apps/web/app/(main)/onboarding/page.tsx 0795784dfa8e7eca1c3cf51e8c305be45faec59b17c81adbbdf76f7919c539fb
// input: apps/web/app/(main)/openclaw/page.tsx 04e86aaa23b0cdd7167e6387d10c6caaa3f04692a0b16e09b75f5128a6b2b292
// input: apps/web/app/(main)/orchestration/page.tsx 11a48edb282501b5d8f75e20835bf507ba15893094434e3a564b97328f3ce60c
// input: apps/web/app/(main)/orders/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/orders/page.tsx 51cb3ae46e22a3fc7512a4e9a7797520fdc7458f1167f0f7499cfe6cd8382bdb
// input: apps/web/app/(main)/p/[artifactId]/page.tsx 5a11a69f0d9e0e578ecbcdcae244eae2d9eae9ae91b09cdcf353b5cec52e762c
// input: apps/web/app/(main)/patrol/page.tsx 6df3c55be246eccc6310978be9c700b59f249a2dd394e0f52bf44d62d0d3063b
// input: apps/web/app/(main)/payment/checkout/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/payment/page.tsx adb7d713f976abd559a9140ff2e8e621d84578126f77f92516389dd90c1552ee
// input: apps/web/app/(main)/personas/page.tsx 629de916b2e81ea48670be6b772e52f8f5ee097d49f917d3be806118ac08e68b
// input: apps/web/app/(main)/plan/[id]/page.tsx 6ef1b0771e42fef7b7fca3d028979e206ed3eb9ba4ef0f48c2424a8d29a03674
// input: apps/web/app/(main)/plan/new/page.tsx e2768c71f66a20f9466d9b593d95ddfb675ffc74e5fddd97eb76455c9ae1b179
// input: apps/web/app/(main)/plan/page.tsx 2ae6890483dec0d36b38fed34db85b7f3aa3117de6df911ee881bc638d08b7f6
// input: apps/web/app/(main)/play-beta/page.tsx 39fb70a9e3d57646df021fb0ba0e5e0488a08a0bab76b6b7464a98077df4dc61
// input: apps/web/app/(main)/playground/page.tsx 4b1e26f5f8b27a81fe8906abb4487ee3b3e21b44b3cb2a35c50df893d8d26f39
// input: apps/web/app/(main)/plaza/new/page.tsx 415ac985e5a729c7f86bdff0fcd8d9d7f81ecbdce77480f9a8d458aedfbafe46
// input: apps/web/app/(main)/plaza/page.tsx c49b6472779adc5619e2863f5d40f5a51e1a6f1c78dcce0ed02805e5f2c65a24
// input: apps/web/app/(main)/plugins/page.tsx d6bc20521b2b7e0cc4284e335b0ece723c9c7423db69ab764817a0697bda0f5e
// input: apps/web/app/(main)/points/mall/page.tsx 7696ae2adaf29e9e2e0f8241620ee8a3f777c01c54ff9dc078b0a31058c7921f
// input: apps/web/app/(main)/points/page.tsx c4878238f927856d3574d8552878fdf43e86d3d46517dbb9769aa0165a7ab01c
// input: apps/web/app/(main)/points/sign-in/page.tsx 4d709dab550288ff6169b6f98d54ca2f038f4d108fd779833140863d3cc13287
// input: apps/web/app/(main)/points/tasks/page.tsx 92b008d2897c03a15df391cca31836c23396969ae8c058f27afeccdff9fdf1bc
// input: apps/web/app/(main)/pricing/page.tsx 943b2bab0d2950769508fddee9c2b92070efd7682f89e4e668673e4e8ac25755
// input: apps/web/app/(main)/products/page.tsx e59560a1398fe7e2c229cf1e841215df0b8b4fbcd47016617d21877048298bc7
// input: apps/web/app/(main)/publish/account-pool/page.tsx 59604af19a3976656be46e734e1920cce2e5ed1f5ff62ced47bac644c479b32c
// input: apps/web/app/(main)/publish/accounts/page.tsx 6b3de5907311cac075d184762258d2bb1a973006943e401d6be8bd53f515faaa
// input: apps/web/app/(main)/publish/ai-draft/page.tsx 1bc837ed29182109dc4fa3c2d2d2a0f6ad08db4e06e0de95a397831c95ad3210
// input: apps/web/app/(main)/publish/analytics/page.tsx 0df9030c2f6c49ade99072be9eb6ae72ac35d84ffc323f976ddbd00635ad64f5
// input: apps/web/app/(main)/publish/calendar/page.tsx df1786a7461584ca457c3f926c035064e7eed9facda7e80820e613bc8fa7eb45
// input: apps/web/app/(main)/publish/history/page.tsx 368a5799fdce3fa8eba495b886022c76a5da18c45d061eecb9cfbdb7745ab08b
// input: apps/web/app/(main)/publish/monitor/page.tsx 11e0ea02def14ecd6ab160a8678607beba16f18d65a9ecf7e0ea278c58615c04
// input: apps/web/app/(main)/publish/new/page.tsx 03acc5122d76b18e1332819c3f8fdc65929fc711e302b1e2f45daa0c2ccd6e73
// input: apps/web/app/(main)/publish/page.tsx 025bfd64c597975502e3d0288499828e71d781fb4bec57555080d35008167287
// input: apps/web/app/(main)/purchase/page.tsx d13e2911e51dff7ccd983699c2e38325d9511b3d0f1005ff563ea85d182d4e7b
// input: apps/web/app/(main)/qoder-reset/page.tsx f6822ea72af29ce0882d1d3791ef512cc5a69e5edcbf578a713aef1d32399407
// input: apps/web/app/(main)/ranking/page.tsx bc4a481108231720ac83930eb7cc4c4ecaf3714e34488d112ff46034ce2b39d6
// input: apps/web/app/(main)/rea-capabilities/page.tsx 9323716f63ab8061f8ae4b40c1511cfff8bf8042f220410945d4b5cc3eea4714
// input: apps/web/app/(main)/recruitment/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/recruitment/page.tsx 221de355da545ca4414ec95488985a12b5b823332db313dc25b17ecfa66a52f0
// input: apps/web/app/(main)/refund/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/refund/page.tsx 006faec657541cc387b5ecc293037a456887068faa8e88260ad1bc294aaada54
// input: apps/web/app/(main)/registry/page.tsx 4691874cd95a0be5b33ea461116331ebdd1dfd900bf62491678b1abb2bb77fed
// input: apps/web/app/(main)/repo-wiki/page.tsx 1147d452b0676567002ced33c48b40b5f03bd9601fd5c3851580533158c23e24
// input: apps/web/app/(main)/resources/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/resources/affiliates/page.tsx 741102e8c51ce0fb3312df400eb69eca320ca6ea1122b6afa274e114f9938d97
// input: apps/web/app/(main)/resources/edit/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/resources/page.tsx e8a2a022c2e03a2fae06495b8b82ec20685a308b195418d1913072d014fba48a
// input: apps/web/app/(main)/rules/page.tsx 0381973a81bd924ae578ddf66d64a073edfb0799ba35fab894721323020b2c3b
// input: apps/web/app/(main)/s/[code]/[[...pagePath]]/page.tsx 7a8f95a36ea3c673aecde7ec1fb067927cc82d04089f47a8126f0ff0045deeb2
// input: apps/web/app/(main)/sag2/page.tsx 1789bba87251e160bd4ab6da8818dcbcded282c16b948195b6427472efc8f0ef
// input: apps/web/app/(main)/schedule/page.tsx af547f54c6cd2d4d285fac27bbde9eb52a5a4d56ea9954591ca1af046d76e190
// input: apps/web/app/(main)/search/history/page.tsx 2c1dd26690df50eb4d8118d36495d72a10ebeb0d909a7c7f906541d38b00bd85
// input: apps/web/app/(main)/search/page.tsx f1d589546768f40ec996002779cb38cb6478019084bff191098998fbab2e0137
// input: apps/web/app/(main)/security-audit/page.tsx 6b5f0cf72b65ec0f0d79ebde0203c2f6d5aa6041a01490e2a6f526427e7c471a
// input: apps/web/app/(main)/self-healing/page.tsx 80ed8c70d9de54a72222a34a5a83ed72d527344000da8cc30b92fc0bec0e13d3
// input: apps/web/app/(main)/self-media/automation/page.tsx c2fbc827df50818652f02f531c38e0694aac8ade68a37b8998bf77ab6114a7eb
// input: apps/web/app/(main)/self-media/koubo/page.tsx aa3ae9bd502ad7d7a563790696c3e17d18735cf922b359ee2d53de56a780fa63
// input: apps/web/app/(main)/self-media/wechat/page.tsx 5e6af225a93929854f9aa98a873f572904c18f5a7e0d23e3804b0ebbdbdd588b
// input: apps/web/app/(main)/services/page.tsx d90cdf2df46622255d2d42511ce08a02012b17bfc0f59672551a987330d75b2c
// input: apps/web/app/(main)/settings/account-deletion/page.tsx f89befe5a239fcd880220164d243e779e7dc1aae31dd9b85609cb1ad9ceb419e
// input: apps/web/app/(main)/settings/activity/page.tsx 80e1c2712f549c8e6ab35c98bfa98dfb89efd9943e7605c2e81c2376f5ff97c1
// input: apps/web/app/(main)/settings/agent-security/page.tsx ca05a822d665602f313a6a043c67afa0dcaa05744fd644450f2d9985e4d89585
// input: apps/web/app/(main)/settings/api-keys/page.tsx 3704b44b99e48720de1f0e78476ba8d4afad9ed2831a1f85cbb0b032aa89ab1c
// input: apps/web/app/(main)/settings/appearance/page.tsx 73778f3c9c55a74571052588bc4260f8a08defaa2470666686fae01334f74e6b
// input: apps/web/app/(main)/settings/authorizations/page.tsx f6a03abd2af8bb1f24ee1556fa06fc8bb781caae50f4d7b354efc5094ad3b74d
// input: apps/web/app/(main)/settings/billing/page.tsx f0bfb3a9d58dc1f6351801abd33ac5bedbd8bf30a1e5c2ce3902d951a1a308c2
// input: apps/web/app/(main)/settings/connected-accounts/page.tsx a944f8ef01d7fdef5f86ccdd28600b55f559ddb5e2b2bcdb64c9d8bc4a85bdc7
// input: apps/web/app/(main)/settings/dashboard/page.tsx ab3964b69bfe72fa85dc89040836e28df7eaaea97fa74a50f07e7156e72b0f5f
// input: apps/web/app/(main)/settings/data-export/page.tsx 7d13f61404b30c2f4045bf1c006e08a85653d43dbfd50d0c162d849d160f8fa7
// input: apps/web/app/(main)/settings/data-rights/page.tsx 683ac5e236e30850e92a6af5c3e92f6a6c4d63e3c7b19b455ef750d3b3d6217c
// input: apps/web/app/(main)/settings/devices/page.tsx f2a1ddfe8322c5eac3d21fdc014400724ad03b8b5e5da2519dd95e26ee80b021
// input: apps/web/app/(main)/settings/gateway/page.tsx 6219e71ffe0a14921c34adc3860b1ce778beaa3b7bddcfb56250753748d808f4
// input: apps/web/app/(main)/settings/icp-record/page.tsx f5509615729a8667cd5d2d18487718633d6f15ca4f61006e4c97125462f944e4
// input: apps/web/app/(main)/settings/import/page.tsx 9e49212d6f9848f388eca762454c045a5437f63f0d6d9d721ec141c61ea6803c
// input: apps/web/app/(main)/settings/llm/page.tsx 2451410ee172d359417a746bf7bfabbb88d38597e2f1c60465c31564beeb48cd
// input: apps/web/app/(main)/settings/login-security/page.tsx 5ce5a5242efa4b6be882f748cfc4d64328aecf2ad445657cd1766d89441f5b27
// input: apps/web/app/(main)/settings/model-record/page.tsx d97b21364debfd2f1b7a88e4d20580f7fd3e2a1e232eebc401b2934a972a6692
// input: apps/web/app/(main)/settings/notifications/page.tsx 22f9b91e9a74c8ba6a0d81ba1920ccf84ad83a89c9b1e47acf0a54fbcf30a9ed
// input: apps/web/app/(main)/settings/page.tsx f6e1ae6d7464693bf940b9e7dd046b99e457eb7ca4148d24f557412ec83cc01c
// input: apps/web/app/(main)/settings/preferences/page.tsx 9dfb63470a3ea3520c127b1c3c0da8176eca7da8f6e4f7a51f2bbef0d2a088d7
// input: apps/web/app/(main)/settings/privacy/page.tsx ebe0dca234ce9974bb24f4f609afc7f85109bbda8ebf2793e5a6437c7cf05e96
// input: apps/web/app/(main)/settings/security-log/page.tsx f39648f97be772b988152a04bb85ff8f74b36af92dad63226c3be4e02dcb2085
// input: apps/web/app/(main)/settings/tenant-apps/page.tsx e80242c297798e62ba110a83bc92961b178ec2f175e5d2aeaa1f43848d74241c
// input: apps/web/app/(main)/settings/usage/page.tsx 64183e42dc85f817afd5a3fbef1fec4f2ee9384ae0583c8a466b71ee195e98d7
// input: apps/web/app/(main)/share/[code]/page.tsx e085586f956f421bd2e90c01622318e90693e61dc9d7c4490043663c033f5f2a
// input: apps/web/app/(main)/share/page.tsx cb6dd0fbe4c9fc9152ca47c858d0bf55c5714531dae36d8a0592d570c1852d4f
// input: apps/web/app/(main)/skills-market/[id]/page.tsx 375156277b8f29777e3314440b600cb7586a38ade6b7e123bcece30e1da59415
// input: apps/web/app/(main)/skills-market/earnings/page.tsx c83a7f6d312f6e7fa5ccf03c811c9b9069e6cfc39026e7ba58d45a74fac64c20
// input: apps/web/app/(main)/skills-market/page.tsx 48824bc2ac16b0da615a2d39b929aad3afb8e8d6b93ea207658f0d72c438ecdb
// input: apps/web/app/(main)/skills-market/purchases/page.tsx 5c93a57d6894f280e3e77eacbbf5614d09ece341a25a1ab6b767aa7f224b79fa
// input: apps/web/app/(main)/skills/market/page.tsx be44c0bf5f5521e8927a8b3d977dad0d8ee4bbeb4e2758061e30ffff463855bd
// input: apps/web/app/(main)/skills/page.tsx a797d6f2d444835f3e4e5e44f403572a54bff133f7a52f392de50a6c5aa167f3
// input: apps/web/app/(main)/spec/[id]/page.tsx 6ef1b0771e42fef7b7fca3d028979e206ed3eb9ba4ef0f48c2424a8d29a03674
// input: apps/web/app/(main)/spec/generate/page.tsx 0d9c16673064a936129b9595a88cd38e6b97798d10757acb06c842b0f5e30317
// input: apps/web/app/(main)/spec/page.tsx 0b4a48525e28f18867ea4901b8e57427252523037f1eb9c2dd1fe47041652d3e
// input: apps/web/app/(main)/spec/templates/page.tsx 38e2784d0fe6bb0ce265b772fc6477b59a30b9bd766cd8c5803abd15669b79d3
// input: apps/web/app/(main)/sponsor/page.tsx d1e37ecc74e6e913c24bbc5b139e6b91f9d5a388070f789c792ce023060b60e0
// input: apps/web/app/(main)/start/page.tsx 97df83fd7fcf61e5d78b4246097b458409c57474c3fa362eed1beebaa5651406
// input: apps/web/app/(main)/stock/page.tsx 9fa3f25d19ac5e23cf9e5e5705a9c1589e7e4e11b8a4cf5586ba26c7f7752176
// input: apps/web/app/(main)/student/certificates/page.tsx 0b85a4e92e1c29f85d482ed95af58628efb4813828fa8a2f3f4dab98f207ff8c
// input: apps/web/app/(main)/student/my-articles/page.tsx 792a0b8d457ec39bcc910e1c0a419b8ffd3be2c865202baad60dcb79b987cfba
// input: apps/web/app/(main)/student/my-asks/page.tsx 41a955d564d0eebf7d14c0ecd3011966e149689444c2eeb739deb273eb7356fd
// input: apps/web/app/(main)/student/my-circles/page.tsx b78437bebc514d30514381785596b4af3d17eb6965e9156e8b0c0d061f70d46d
// input: apps/web/app/(main)/student/my-comments/page.tsx 5d64db2941307e3087f0da7041f5c7b645456ff3d81873ef80521a0057db0b6c
// input: apps/web/app/(main)/student/my-lessons/page.tsx 3bbbb8780cb2c5ba81e981e63462748de167625214640ec9a420666ddace3a91
// input: apps/web/app/(main)/student/my-resources/page.tsx 03e82a8f809702031ba978cb7516814877907d0b7e48791d44e17cb79ddc30ff
// input: apps/web/app/(main)/student/notes/page.tsx 0f89b976fd4297dca93a9b894099e6f1dec7dbb5a2926ae6b1ae402247d8aaed
// input: apps/web/app/(main)/student/offline-records/page.tsx f44b31fcef4a4b74fdea567d01591a3950b19a31b8b27623bcc8a920a56d8af2
// input: apps/web/app/(main)/student/page.tsx b0158f18416e97b6b1f7ce28a8af7d2954cc4e21f7e879e9a907099be64d7224
// input: apps/web/app/(main)/student/papers/page.tsx e5ccb7a654cc27200a950c8cf823597ba319193e1ede3e75db3ce7efd8261306
// input: apps/web/app/(main)/student/wrong-book/page.tsx 81a52ef04379006e37cd05f54b46802fa1cb6f11c17f6996a46ea563b3c7a693
// input: apps/web/app/(main)/subagents/detail/page.tsx e52e788215140d3d839c13ce3055365e6f673329d970c4ee5b36e6b2e2f0235b
// input: apps/web/app/(main)/subagents/dispatch/page.tsx 5567282b2a9648e80f87e65c071c0e34e1138a616a067a49d937dda1ce745195
// input: apps/web/app/(main)/subagents/page.tsx 2756e66704a7d80c81f575b0cbfc124002042531d8264f7b14b12552123354be
// input: apps/web/app/(main)/subagents/topology/page.tsx 1cf8fc903103fe97615293e4be0442ade6e946fa6ba6472766fe9810da72b8ef
// input: apps/web/app/(main)/subscriptions/page.tsx cdf1c10374dd318ca55765ec85587236f32a220a21e9cb4be2095bf2c2fd3308
// input: apps/web/app/(main)/super-agent/page.tsx 71fbdaac8476b328ac08d6769bebe77e0047f1459bc09a2684c0007a86842235
// input: apps/web/app/(main)/support/page.tsx 9412a92357b299f8cd1f9346f300d5e87ac338f674d6e65143d2c979f11db5d4
// input: apps/web/app/(main)/tags/[slug]/page.tsx 5b2feac9c216abee8beac288b92a053b687c268f15054f2496260c71954fb3d3
// input: apps/web/app/(main)/tags/page.tsx 63373c44bea4c174fb4c39da465af270db6b131a489c9902564e9a59b4f6f1d4
// input: apps/web/app/(main)/task-receiver/page.tsx dee26329f92fabbe2c2d65210a6f781f306f821070cc6c3dc270d486f65491da
// input: apps/web/app/(main)/team-knowledge/page.tsx 198776aee52f5a3861c15e18aa8627e1f29a2e72420ffd14109d985f9b2c881d
// input: apps/web/app/(main)/team-memory/page.tsx 3c88fe24efb301210053b8f298a56138eabd461c464b0a5170fdcd07bdca4d2d
// input: apps/web/app/(main)/teams/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/teams/page.tsx d17661658b823260f0d1a181785324fbfddb99e0f1bd7991b4bc7df56665e2cd
// input: apps/web/app/(main)/token-value/page.tsx 31fc36d1fbe227bbdd45e1b5ad58291a44df7a51d6ba53d7af0e9b42b4fb86ef
// input: apps/web/app/(main)/tools/page.tsx df639a7d223093c509818987ba9fbd0ce502f56c303bd582ecd04a95e8d0e0f6
// input: apps/web/app/(main)/tools/pdf/convert/page.tsx 61a27e606a8cff426b1fb57bdebd32321de2b6d5eba1b0e7983e86036deecc09
// input: apps/web/app/(main)/tools/pdf/merge/page.tsx 81bc726c5e5aca8dddaacd0e45f137f3c5da4263a0a67d35f34e01480fa485e6
// input: apps/web/app/(main)/tools/pdf/page.tsx cdb4202a521c5a9fc520cf958ea71ad42d05bbc36054e4176824471f1376f691
// input: apps/web/app/(main)/tools/pdf/split/page.tsx fe8a6c671729ad69835007524841d8878446406137dc09918ed617f1b6d9063f
// input: apps/web/app/(main)/tools/pdf/watermark/page.tsx d4f8d5d5d65b4bd942647909deb5040b48aeae0577dddc4de5ce30a303997440
// input: apps/web/app/(main)/tools/voice-stt/page.tsx 3ca8918178817ad274a55ac5252a764cbc0b83444ff9c26cff3cb44f9fee439d
// input: apps/web/app/(main)/topics/page.tsx 2d5cd3fadd36ebdd2a9947068f82edb08c40b818e8d58e65400a39cda982e29b
// input: apps/web/app/(main)/traders/page.tsx b8aac4ef4fdb78783f3016e8f532795eb7ef0ca2ed876a63e31599d252c7ed37
// input: apps/web/app/(main)/use-cases/ai-design/page.tsx ab76b34ea31f16c111ed00c31fa3d0031347379ff3d7a02d472a667f561c8258
// input: apps/web/app/(main)/use-cases/ai-edu/page.tsx 4949642be13d56125a5e3d79a4a5d8773e0c48f7d303a2044fd94e27d29ecfe7
// input: apps/web/app/(main)/use-cases/ai-marketing/page.tsx 1997d718d8c575ae7b9ee4aa50e80b5635d9331148026136433a48ec7d6b29bd
// input: apps/web/app/(main)/use-cases/ai-research/page.tsx 2470c07f0f53aba6b4cda161680b2faf020d38fc08144ea89d23754aae1ea07c
// input: apps/web/app/(main)/use-cases/ai-translation/page.tsx 6e15bde81f112e8c4a97a25adde286e09dc204f6e373cc080355b34cee1b7b65
// input: apps/web/app/(main)/use-cases/code-assistant/page.tsx d9de489cf954ec0ad6cc52415258da0a50a545f854471f4d1f09fa29f95c40e7
// input: apps/web/app/(main)/use-cases/content-generation/page.tsx 69310e7848a5197afc35bddd5bcea392240893ff04f2c6c31776320155137fe3
// input: apps/web/app/(main)/use-cases/customer-support/page.tsx d71e0b6ecc6587a0517c7c5e1e268cab2e0a3f7d74f1fd2338c4b820c928043e
// input: apps/web/app/(main)/use-cases/data-analysis/page.tsx 3c80adadccf1264e5d80788e96933b47d8584718dc2137f4808f86910156f53d
// input: apps/web/app/(main)/use-cases/hr-recruiting/page.tsx bf0aa4d162553f2191dee8f802e6f97115a96a52f8be2e49fa6094c1efd869f5
// input: apps/web/app/(main)/use-cases/it-ops/page.tsx c435496cda704d1b0db911a194619646faaa1f369dec7d43ddef565b74014c97
// input: apps/web/app/(main)/use-cases/knowledge-base/page.tsx 923bdfcdc92ab93a28861e475406a171ba746d2fdbaed98b0f7f2ab007a2444b
// input: apps/web/app/(main)/use-cases/market-analysis/page.tsx 94c0e364a396f71f771b4f8e212a2ae4cad3d94dafefec750cbe26e508b42d9e
// input: apps/web/app/(main)/use-cases/page.tsx e4dfa31e9b5da38a1e0fb15a572f432cce3e6408f09832719ea3a80d65251e9e
// input: apps/web/app/(main)/use-cases/product-analysis/page.tsx d02bfcd6e18c5d662c1e9f0e7d855fba6aee0eec4bdd04808f2c8fd01b33e030
// input: apps/web/app/(main)/use-cases/sales/page.tsx 4d3aa83f20324fe883142d356539733d10847dcba20b3045ddb27910f682a396
// input: apps/web/app/(main)/user/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/user/articles/page.tsx b3ec6bf6c01ec93ed13bd293f744ab12ae6b7f5e519a63e63f24cd005e51dc37
// input: apps/web/app/(main)/user/ask/page.tsx 8afbed096b960bbbd91a2f101cd0e73ca47d01e5347cd925fc798d39664473b9
// input: apps/web/app/(main)/user/circle/page.tsx d3984a9c4eec9a8a6d3561e412db2925984db8049b12502ea243e9caf121f503
// input: apps/web/app/(main)/user/comment/page.tsx 522fb0cb3fceb65c5790c3ee549bb984c8de4c976a68ade7b3c311bf615da34b
// input: apps/web/app/(main)/user/exam/page.tsx 684358b93fc175aef8b9b2da79f1fa2386efbaf9af40733702a8af0163528594
// input: apps/web/app/(main)/user/fans/page.tsx e53491a7f580f142a7b84dd63174311606f7730dde422efc75be7f7c45477bd7
// input: apps/web/app/(main)/user/follow/page.tsx b8ac335c8ca84122b74c6941fe0a41e2ab15da2767d7494d9ff65f31badb104f
// input: apps/web/app/(main)/user/learn-record/page.tsx a625be4b51d4158bcf34b4b92f69ddd773a7c0c851cfdc9355370896bfc544e3
// input: apps/web/app/(main)/user/page.tsx 89029017ef80c175a5770955724af13d07dd753203f2c6c4b5d323279a92f5dc
// input: apps/web/app/(main)/user/profile/page.tsx 5d7c934c7be1d40bf05d0e443ac4e098cda1b6c621f1777490cb0909a09e8e90
// input: apps/web/app/(main)/user/qr-code/page.tsx ae0032d3dca3899e7f376542b9f17ea0fb8ebd9101c0e739e811d32cf973bf8f
// input: apps/web/app/(main)/user/realname/page.tsx 398f52d89ee768775e32b0c6e8d667653b8b47f7eac22f40747c5074911b9436
// input: apps/web/app/(main)/user/resource/page.tsx c66a1b5fc8119e9b88e4f01238cc4f97862b86064eb228fdddd8b2363576dd58
// input: apps/web/app/(main)/user/security/page.tsx b2186e3d7f6f5aa4864229f3297bc681c796b9628ba328acf32a2b04730ff76e
// input: apps/web/app/(main)/user/sign-up/page.tsx 1c193e10f3af4b5e6133b02722cbc9fd40a7744e932875a8266c167aad35f187
// input: apps/web/app/(main)/user/subscription/page.tsx 0e0de60ca864b7ac49c010dfe5adb9057982d0c15c77fa28df66ada54853e561
// input: apps/web/app/(main)/vip/details/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/vip/page.tsx 311214c2f19d4a6ef407ba908a214013a8b5faefd7c3798b90380bb4aab4c8ec
// input: apps/web/app/(main)/vip/trader/page.tsx ab0a543b0994b53976e1b6d461dd1ed321d0089f23108af29e9b5ff8a750a616
// input: apps/web/app/(main)/voices/page.tsx b5ef58b7c9335f2c61fcdabf57bc0c966448a2148397df52004afefec8fb2ead
// input: apps/web/app/(main)/wallet/bank-cards/page.tsx 33fa38ffa3a2db0fb3d8d17b0ebdedee732cc2b49486c583736709487e257467
// input: apps/web/app/(main)/wallet/page.tsx 50924a1ed82f342bf144ccd5bc02e535859fb95511d4b5995b0c5f5c8c0c989c
// input: apps/web/app/(main)/wallet/recharge/fail/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/wallet/recharge/page.tsx dc169c6a689344eefaa1aff2d985ee5a4e58a531e61e433b0d9f9736b331e611
// input: apps/web/app/(main)/wallet/recharge/success/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/(main)/wallet/withdraw/page.tsx 9b8210a9a30b54cd494f5cbcc128f93320aba0451e84e4d9e183cdcee7265919
// input: apps/web/app/(main)/wallet/withdraw/records/page.tsx b124ebd1fa1ffef7dc9bec63c356908e04d8606235b98954233f366018c95c9e
// input: apps/web/app/(main)/web-tools/page.tsx 7757eb8d7c436ebf9654b8688d271d9b4c21380ea0991e34d1341d61c746d9e5
// input: apps/web/app/(main)/workbuddy-reset/page.tsx 383214ca53c63b378e0cc74f7083fc0fcfa4cb1ea602a9943ab41567ef8b4b34
// input: apps/web/app/(main)/workflows/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/workflows/instances/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/workflows/page.tsx 1fe8463c602943be37968981c9536a5a3fe40d0c5fafb692d7677f12b2fc4aad
// input: apps/web/app/(main)/workspace/[id]/page.tsx fbf9b9d47070fb145a9e10246c12f8fbf8774cf44bde8e8a7ab08d9b2cfd312d
// input: apps/web/app/(main)/workspace/page.tsx 658439ad3160796c592b5b448aa98fcf6150dc1ba6574b91b527c6ae055cb2e2
// input: apps/web/app/(main)/workspace/permissions/page.tsx d459eb24bdfdf2da8319c46dc1645c31e752b8f1593dd5f08d7943e5458595ba
// input: apps/web/app/(main)/zh-TW/use-cases/ai-design/page.tsx 261cca5c161edabc763a3351ae185c9076c40e9c17237a5df4205b9bee884df4
// input: apps/web/app/(main)/zh-TW/use-cases/ai-edu/page.tsx 84faee197cf182120bbdff2ac63b3381313fa9928dc14c0a7f7c5338be8fbe56
// input: apps/web/app/(main)/zh-TW/use-cases/ai-marketing/page.tsx 90d562bd8aaaf49b6c16da167c6926f00724f856cefd10c9d5b59747f3a592f1
// input: apps/web/app/(main)/zh-TW/use-cases/ai-research/page.tsx 331f4fe4dc2b777714065ed4f7ffd29ab1cc2a236ccfad10ce3a94db47db8ce6
// input: apps/web/app/(main)/zh-TW/use-cases/ai-translation/page.tsx 3830645f1433d1102fa83377cb1f1ceaa1dfac6a42585ddf468d21eb040963c9
// input: apps/web/app/(marketing)/page.tsx 3e84b4f4b53eda62056124ac69e7ab627b5893adf3adc54485af8bc0efb0c4d0
// input: apps/web/app/(pilot)/shared-pilot/page.tsx 06067f2ca243d82cc919e83b3746d13ee5aac3342a73d13171349d8e5dc21f9e
// input: apps/web/app/browser-pip/page.tsx 9324d5120f51fc442640125f6b6f784e5710c80b75be52d7311b510b6115022e
// input: apps/web/app/e2e-harness/markdown-stream/page.tsx a23547a68840bf27d1a903ffeb939ba5ea01b2e6ff4743d6bb14bcb4492091ca
// input: apps/web/app/en/agents/page.tsx 5afddbef3d8a7c041a32ac9df025bf41d7316d71c6bdfd401b9ddc8655c0bd4f
// input: apps/web/app/en/docs/page.tsx 39a535a7f7af1a2d40f9902852b588d49c8afca607f3a3f266a3fa5c7ffd5bbc
// input: apps/web/app/en/models/page.tsx db31f992272eba11e866472c1b3c456b282f33d8bbf7a9236271c18a840e4f83
// input: apps/web/app/en/page.tsx 6b491290d9707ba4da82a6c455cdd6bf4d0051f770115b952ff3295e61d3895d
// input: apps/web/app/en/pricing/page.tsx de01deeb52e5e2d7f5afc6db350b48aa78c45c8bf047106e89aee2f2b8fba0a3
// input: apps/web/app/forbidden/page.tsx 5f5a12777088d363cc93db79ec2157e05034876e42836129708043f09d9b5aaa
// input: apps/web/app/gen-ui-audit-verify/page.tsx c1285f0dce713d78b66a9df8446b564236fd1b8e7684ae99718c578d9cf16e21
// input: apps/web/app/h5/share/[code]/page.tsx e085586f956f421bd2e90c01622318e90693e61dc9d7c4490043663c033f5f2a
// input: apps/web/app/login/page.tsx 70fea94481f67b0bad2da54d1f0a193c30248dd2402ec035f12c2257e84fc3f4
// input: apps/web/app/m/master/page.tsx f8b6d69b2e2133e8b14357d17126696c9474e4f67a715ce5f8c77341f85f2e83
// input: apps/web/app/sso/[provider]/page.tsx 901b648e71b8141283f10a222a167ec61add3927f07ca1a8ecc3449fac0ac0c4
// input: apps/web/app/sso/auth/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/sso/dingtalk/page.tsx bb007a17f7e718a5face03721b633f60a926685966b8c707976f9129c9757988
// input: apps/web/app/sso/login/page.tsx fca758387e7e471be8bb2aec12db70cd03b8ad593f6eca73a6a0deb45de727a1
// input: apps/web/app/sso/mobile-auth/page.tsx 7869231d7f8623a51a73287bf7f73db0dc9c3f00aa87fc6c6530fa4ba64eebe7
// input: apps/web/app/sso/redirect/page.tsx 8e9b0015795b7dd3df27e8245e2388ab64e8c3cda31710e718d39155982b2e41
// input: apps/web/app/sso/register/page.tsx f4a9b64adc828e5ff68a5fc8dfcd80e6cdb05eb932c5fc278b12e0fb3ee2c3e6
// input: apps/web/app/sso/wecom/page.tsx e18d0a46491f52bd9d6ac57e02fe897b1655568e4570f5fc038086b438cecded
// input: apps/web/app/status/page.tsx fda8dc5f618d8aa05533f134e9862cd61533faf8ef5ed5c53d77d9470bd96323
// skipped: excludedTopSegments(sso|h5|api)=9 pages; duplicatePaths(保留先扫描到的)=0
// generatedAt: 2026-12-03T12:00:46.802Z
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
  { path: '/admin/agent-rule', param: false, group: 'admin' },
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
  { path: '/admin/resource-product', param: false, group: 'admin' },
  { path: '/admin/resource-tag', param: false, group: 'admin' },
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
  { path: '/admin/skill-batch', param: false, group: 'admin' },
  { path: '/admin/skill-categories', param: false, group: 'admin' },
  { path: '/admin/skill-market', param: false, group: 'admin' },
  { path: '/admin/skill-stats', param: false, group: 'admin' },
  { path: '/admin/skill-versions', param: false, group: 'admin' },
  { path: '/admin/skills', param: false, group: 'admin' },
  { path: '/admin/sms', param: false, group: 'admin' },
  { path: '/admin/sms-receive', param: false, group: 'admin' },
  { path: '/admin/sms/operations', param: false, group: 'admin' },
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
  { path: '/admin/user-agent-audio', param: false, group: 'admin' },
  { path: '/admin/user-agent-context', param: false, group: 'admin' },
  { path: '/admin/user-agent-image', param: false, group: 'admin' },
  { path: '/admin/user-center', param: false, group: 'admin' },
  { path: '/admin/user-margin', param: false, group: 'admin' },
  { path: '/admin/user-stat', param: false, group: 'admin' },
  { path: '/admin/users', param: false, group: 'admin' },
  { path: '/admin/video-logs', param: false, group: 'admin' },
  { path: '/admin/visit-tracking', param: false, group: 'admin' },
  { path: '/admin/visit-trend', param: false, group: 'admin' },
  { path: '/admin/wallet', param: false, group: 'admin' },
  { path: '/admin/wechat-hub', param: false, group: 'admin' },
  { path: '/admin/withdrawal', param: false, group: 'admin' },
  { path: '/admin/workflows', param: false, group: 'admin' },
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
  { path: '/compare/ihui-vs-n8n', param: false, group: 'compare' },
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
  { path: '/member/subscription', param: false, group: 'member' },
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
  { path: '/n8n-agents', param: false, group: 'n8n-agents' },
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
  { path: '/purchase', param: false, group: 'purchase' },
  { path: '/qoder-reset', param: false, group: 'qoder-reset' },
  { path: '/ranking', param: false, group: 'ranking' },
  { path: '/rea-capabilities', param: false, group: 'rea-capabilities' },
  { path: '/recruitment', param: false, group: 'recruitment' },
  { path: '/recruitment/:id', param: true, group: 'recruitment' },
  { path: '/refund', param: false, group: 'refund' },
  { path: '/refund/:id', param: true, group: 'refund' },
  { path: '/registry', param: false, group: 'registry' },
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
  { path: '/vip/details', param: false, group: 'vip' },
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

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
// sourceCommit: a5b54162c2682399ee35c9835513280d28bacc85
// inputsSha256: 2774d64eccf6d520c4f20fcb67b457776cbc8c12f5138f78f842cee8f73c1570
// input: apps/web/app/(auth)/apple/callback/page.tsx 89fcde351942f1e6cd19e976c3fec39222e80a77396a1d413d16f450d9f95cd8
// input: apps/web/app/(auth)/callback/page.tsx 5c520fe4b95ed2f55bc6ec9b171f5cdd1deab6834238931021082337e3fc26dd
// input: apps/web/app/(auth)/forgot-password/page.tsx ebf3e4b50c09d9871131b9fbdc5cddb79c0f9c73bc5775c5ce56dd08a0fa2443
// input: apps/web/app/(auth)/google/callback/page.tsx 778afef2ebe7dc574ecbccd2167821beeceafc85382cc082b3f6786d2c6b75be
// input: apps/web/app/(float)/master-float/page.tsx 9c68b8a98724c039ac7934a35ee8abd3914f9a9b0566aee94a7990b1f099c004
// input: apps/web/app/(main)/a2a/page.tsx 2b634cfbeb195301b7e6413f7ef32fee169aafcee74d441f1a4195412db3ebd0
// input: apps/web/app/(main)/about/page.tsx eb66db0880fb034f338bfeb9fd37d1ac46dfa09dd2263c7616ec2f81f3860816
// input: apps/web/app/(main)/account-pool/page.tsx 80bda40b8f63d046688e894157f193e345ae1a6d64e98ffc6579b78ce590037f
// input: apps/web/app/(main)/activities/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/activities/page.tsx 9e7a9cc7d0adf040df7fbc5e49c716de8eb3683f09da47929b8a75ee3b2f3b2b
// input: apps/web/app/(main)/admin/about-us/page.tsx 18d3256fea278239df3efffb452066f2df0c75f154ea9a86aa642476955ba2a0
// input: apps/web/app/(main)/admin/advertise/page.tsx 43eb4f0511aab63ce34df8673efa07f49ba3f3640adfea9a18c4b184dfe9b848
// input: apps/web/app/(main)/admin/agent-rule/page.tsx f16c15f1e6f5ba65c67e0c915a42cb1b1751617c8ee581a103e19f412fe992c6
// input: apps/web/app/(main)/admin/agent-rules/page.tsx 0e4d028b958541c9123d2df79e518922d8d3f4c9e0c3cd65d00ca3a6a88ba57f
// input: apps/web/app/(main)/admin/agent-task/page.tsx cadd191090cd2aba0857e6f92aff34ff5c3e956c3341d88345e09bad4f781cb8
// input: apps/web/app/(main)/admin/agents/categories/page.tsx dd3cbcf3a0b7e8fc40a4c31de8139367769b399ba796af585c43c2539869cd56
// input: apps/web/app/(main)/admin/agents/examine/page.tsx f62a1039d96030d4ce0865a566a818994a8f83e15fce3baf874ab09b224f255a
// input: apps/web/app/(main)/admin/agents/page.tsx 6c1af8b7d1727593b83ee8bb2f5ee1785b44c3fb912afdc37862ace8718ef1b2
// input: apps/web/app/(main)/admin/agents/settlement/page.tsx 487e930162ddadb9ae32d23adf7a75decf57224ae6c4527f219a4b2954d72896
// input: apps/web/app/(main)/admin/agreements/page.tsx 3dd482894368242d346524e29b81fb7de90ae33ac2715e23c5a34a9a665cab18
// input: apps/web/app/(main)/admin/ai-cost/page.tsx e0cf1e07be1599a93d631303d2db1a8afb4548ffed21c77a29e0148b571af2b8
// input: apps/web/app/(main)/admin/ai-feed/page.tsx 3ed2fa5736965a05997a4e7a035cdd2d145992daf76f5a7e4ad05aa93ba48a2a
// input: apps/web/app/(main)/admin/ai-gc/page.tsx 45b8b085bcd84a2dd42b91a3d9aa08a466d4ab77b80fd54f16ea0cba50d4b4cb
// input: apps/web/app/(main)/admin/ai-metrics/page.tsx a25fe0306dd1524feb8b8abcd8ac37965c5bcd2dc8e84b7ff65fe0ccbeb2f92e
// input: apps/web/app/(main)/admin/ai-models/page.tsx 04786a0d1405bb8176c87534e653c788e039cb47d20deefcbfd3ca5cdc4375be
// input: apps/web/app/(main)/admin/ai-pricing/page.tsx 37185af86d01c5741c93e87d7d33d0c3c6403cfc68f96a7a96e028d0a826a673
// input: apps/web/app/(main)/admin/ai-skills/page.tsx f7ecefd78d6ced58516553afe7995db1a76223756e45934c7162dae96ce8a79c
// input: apps/web/app/(main)/admin/ai-world/sites/page.tsx 88c455d222d3a3050bd49f9c425c304b45765826b1c2974ee84dc4d4d1d5b9ce
// input: apps/web/app/(main)/admin/announcements/page.tsx 29100d1d2d2143b909c3f2aab861520ceda9565552681c0bd4bb23c61d774a3f
// input: apps/web/app/(main)/admin/api-debug/page.tsx b48ea3c8bec22610139f563144446daf5e71e5445b1ea1a75feb0be0839b2a23
// input: apps/web/app/(main)/admin/api-groups/page.tsx 6de0ccfec7c8c76393eb391a4b6a9d19a9cbc61ff0455bbca6a98bb6b3bff9da
// input: apps/web/app/(main)/admin/api-logs/page.tsx decc04ab96204b89f274e0a0d397ce58673754bbe73696f8a5e9191e5b91801c
// input: apps/web/app/(main)/admin/api-platform/apps/page.tsx 7b4be535b52d4622b1dbd84756abf3f955476725c5f80109b83ed699ec8cac51
// input: apps/web/app/(main)/admin/api-platform/billing/page.tsx 75fe5f321b32555052d1ee437f9890a93e6dae0696025d6cea41952a16521dc8
// input: apps/web/app/(main)/admin/api-platform/packages/page.tsx 6e4f92d131b3c046d1d95913afff4fb508a8b101deffda07386b62d0a373572c
// input: apps/web/app/(main)/admin/api-platform/usage/page.tsx 00c89f942972e7aa456f3b92152c8df5445fa680518fab33452bccbfa31dea9c
// input: apps/web/app/(main)/admin/api-usage/page.tsx 8858c8360a02f7e3161daa1d8f1bb7c5ec0dbdf01b65187cc909ce09b6f44773
// input: apps/web/app/(main)/admin/articles/page.tsx 012497454a135572ac85f393f772386881ecfe2142cb5f4364fd774b8a2d7aa9
// input: apps/web/app/(main)/admin/asks/page.tsx 8bf9245a5894a8b78dccf69330ebebc563f1f263c5b85965830b35d28a767dc5
// input: apps/web/app/(main)/admin/auth-accounts/page.tsx 043aa7c3902a0ede13f38badcc6382b8e19d3a650ca145eee6b8e8e702e528f8
// input: apps/web/app/(main)/admin/auth-dept/page.tsx 4f4dc1ab8250d169b078444b10a86ef2074eff716c64a675afeac878ca198647
// input: apps/web/app/(main)/admin/auth-find-info/page.tsx 4e133295790e8d3edf4370ff6fbce752cb89b10502fc28c6b6f0193a6e7063ee
// input: apps/web/app/(main)/admin/auth-role/page.tsx 421a5c68814c0cf6a66d1150c991005e9fad805c65c2221c03e406334ff39847
// input: apps/web/app/(main)/admin/auth-user-vip/page.tsx 0a604ec2d9e95dd0d14ba611dcac8350b1b4805c45b736104b9c5df888c7108a
// input: apps/web/app/(main)/admin/auth-veri-codes/page.tsx 7f55c8626237433c99d638154743b2f824ffd9d088c8684d25f9f0895fcf6c40
// input: apps/web/app/(main)/admin/backend-health/page.tsx 44ca43197ad3b84142f6f182cd2d4b83042635c859797b9288f0bfd2b8f4d1b9
// input: apps/web/app/(main)/admin/backup-jobs/page.tsx a0fd9673df968a8e75e50a0e413fb65f500df876185de6f3fe4801f0a1fd8859
// input: apps/web/app/(main)/admin/behavior-analytics/page.tsx d6310a0bebefaeeaac6c8c9032048957fa6d2fc1bee1f81d9cd4bea371f88866
// input: apps/web/app/(main)/admin/behavior/page.tsx 7f95f2da32931f73b24bc232d40dce8ddfe8e0def35c2f09654e9cc26aceef78
// input: apps/web/app/(main)/admin/bi-dashboard/page.tsx 6eea05280b6f6a1d84caa4d7ac5c5c7fffcb762f83eb198a5d43b0f7bcabcc3d
// input: apps/web/app/(main)/admin/carousel/page.tsx 0e5880271c030efba6a6093a155677c502c429ce75407d451e672d42db83fcd7
// input: apps/web/app/(main)/admin/certificate/page.tsx 6dc14c334c1d6591cc7efb3f210ad7585d7c096640fec841c5e8cde5d7b3fa48
// input: apps/web/app/(main)/admin/certificate/templates/page.tsx 6e8f16f9deea1dce5b93278edfc2a0dd49aae97c5cf31c65d10ec35928e82b32
// input: apps/web/app/(main)/admin/channel-quota/page.tsx 7c81ec839aa0765c979646ca90da6bd22c60e001840f38d75844e5227035b29c
// input: apps/web/app/(main)/admin/circles/dynamics/page.tsx 513fdf2f30ab985db0e9e6ff94315d6723b85aa412e1a7c62dcd0cae1c0e75d0
// input: apps/web/app/(main)/admin/circles/page.tsx 51562877bf03a1a04df751b0d568afb0a22477cb4b9d3b9229604fa8c12654b9
// input: apps/web/app/(main)/admin/clawdbot/analytics/page.tsx 02790ac39826322fd21f8df2ac595cba8aa118cb71b1378571f4fee7eebc4018
// input: apps/web/app/(main)/admin/clawdbot/bots/page.tsx 4cce6322502afb26868109d937c74d6a2c3b7ed663c0c782db437213f711c872
// input: apps/web/app/(main)/admin/clawdbot/health/page.tsx 9636b0aa774adbe50990fba80844803c25e2b5d29915fa6ba5370bb5c002f469
// input: apps/web/app/(main)/admin/clawdbot/messages/page.tsx 6a3e62c6a387874c5a52c38edb2f48e8ae8865831d8123dbd3e09479d7f40749
// input: apps/web/app/(main)/admin/clawdbot/page.tsx 606f5e839eeec27fc43ba564c044ef6349e8f5afeb1a7ba823597c76741de245
// input: apps/web/app/(main)/admin/clawdbot/permissions/page.tsx 6b52447b2b817348992aa6a47d06e4e1ae24bad06022600cbb25be8d0256e964
// input: apps/web/app/(main)/admin/clawdbot/sessions/page.tsx de98bb5a1057fd481072fb6664230b80940d8d103790013b21ce755d7f116afe
// input: apps/web/app/(main)/admin/clawdbot/tools/page.tsx 7e9c4cdbdac9bd54b327935c8c860876de61299aa730a450d07ba1f01ddb4a31
// input: apps/web/app/(main)/admin/comment-logs/page.tsx 61e19c855e53489ae7062dc327bfb4129cb97cf9235dadce08d0435825d75191
// input: apps/web/app/(main)/admin/comments/page.tsx cfc7b45fc6ab92324a1488f66fba1f4e916640f9beee51434276511a1fa48b4a
// input: apps/web/app/(main)/admin/configs-spec/page.tsx df63f63712635ed77b71dfde6211962d02fa9b520a872c7782d3f0361be8e283
// input: apps/web/app/(main)/admin/configs/page.tsx 47bba4e32a7c2051822a621aeff5c6cf9730826a22506d9ec20fe813a457e8c4
// input: apps/web/app/(main)/admin/contact/page.tsx d38156a72f8c904d21bdd7f1b2e86c5230424c2b72fbfa8bc044e82fbbc42b85
// input: apps/web/app/(main)/admin/crew/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/crew/page.tsx 9e36a66c40e1361d3d9bbfc91053824a015b15c44d0d37515e3093783bad286a
// input: apps/web/app/(main)/admin/customer-service/page.tsx 1c4a3ade78342ead188a16ef53fcde407bdde5d097084d2d2f60bbd5865dd1cc
// input: apps/web/app/(main)/admin/dashboard-stat/page.tsx 96b3ea00a4fa7edc9d2ee54ebe6fe7bed37bd911aa8caadb2d6fcfb22ff22597
// input: apps/web/app/(main)/admin/database-optimization/page.tsx 3aa308a5a6c6219878ec1ab0d5f930df99238e7931a3857577892831a5beed3d
// input: apps/web/app/(main)/admin/demand-audit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/demand-audit/page.tsx ff0de8d0f04a73f1da487821b71e4641f85c10f22b355f20d12e225f11f84ee2
// input: apps/web/app/(main)/admin/demand-square/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/demand-square/page.tsx 16e97ee7b5e1a39006817354dbd815ab131b921c718d60867173ee94d2bdd165
// input: apps/web/app/(main)/admin/deploy-diagnosis/page.tsx d7b69baf41a9d99bb64a5706f3d56fde2f8b75a0d3b095b30430b348d0839e04
// input: apps/web/app/(main)/admin/developer-link/page.tsx d42ea464c2f8a526301bd9bd269e65cbe9e59f95d45ba8e2fe99d5b66ac77b9d
// input: apps/web/app/(main)/admin/developer/page.tsx 109c36aa51fe3f28b2edc71c0a85ef8e88b04fc459ad03c70d7dfaa582e8eb2c
// input: apps/web/app/(main)/admin/dict/page.tsx a4fcd323d605075d508c22fa692863a145457498d0c864d4e362050659b48dbd
// input: apps/web/app/(main)/admin/distribution/orders/page.tsx 802f8298732ebad130fe6dcd73aa04213b713b784497d32ee3d91f08ffd31846
// input: apps/web/app/(main)/admin/distribution/page.tsx fdd42c883c38735bc52da68eeaf7c4e4e87237f758645e453043cabfdc0aefbb
// input: apps/web/app/(main)/admin/distribution/rules/page.tsx ab6bc790d77019112be757177ab487c4b890b2d61d2f1cbf2808e45a6b70aec0
// input: apps/web/app/(main)/admin/distribution/settlements/page.tsx 8bb480a214788650fc8335b5cf7059624a09d66ab9ce5c66e2c843a31335ca22
// input: apps/web/app/(main)/admin/distribution/withdrawals/page.tsx e49ab99b7d05453d3c723e1d077b255310e95201fb65e9c38fbb69235be7afba
// input: apps/web/app/(main)/admin/docs/page.tsx 528d3881334a960aef790382c3f5742d1adf6a513c1ec4ee8523d7816ceedee2
// input: apps/web/app/(main)/admin/downloads/page.tsx 52a844f38547b53faa77033a80f4a9df7e4f596475c30ecafb3ec19a7689d18b
// input: apps/web/app/(main)/admin/edu-settings/page.tsx 3573ecbbd89811672ef00d3ddf784c9a991eed44113764ef1a77e42ec54fdcb7
// input: apps/web/app/(main)/admin/edu/answer/card/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/answer/online/page.tsx 1440f880872f40ae07065d91272d4c3730410aedb2f14206b59cba3e70be66a7
// input: apps/web/app/(main)/admin/edu/answer/page.tsx 6c81013b5d68c42d4325bb962aa4b8658d4c2927621f80fd1cd0bad151534037
// input: apps/web/app/(main)/admin/edu/answer/programming/page.tsx 00ac116a6e5f2ea35065480480bc9f7c96500847d4f05ff81906415ad053c979
// input: apps/web/app/(main)/admin/edu/certificate/issued/page.tsx 3481ae738ef5044283dcf1c90601ad65246f642857a4608c1f19792e32bbb5b7
// input: apps/web/app/(main)/admin/edu/certificate/page.tsx 9682bc55c938df3935d16e2b2a5f3e96224135ff4f1e628b0c0c8023f588c4b9
// input: apps/web/app/(main)/admin/edu/certificate/templates/page.tsx 858bf854c5182b5151373f0a4ea22b0ac04849922065353490c80b6934da39e4
// input: apps/web/app/(main)/admin/edu/class/members/page.tsx de6e948d8618cc78772e13b558abce4496381cf06336016c4b37c35081a5cb1d
// input: apps/web/app/(main)/admin/edu/class/page.tsx e24564a59eacab410ab819c25c7ee41b44dc3d8862d41c5730bdd2ce237d4224
// input: apps/web/app/(main)/admin/edu/class/schedule/page.tsx 917500c01783a30b555d29f310245c61c35fb94cff52f6f0f4437cb1b76908b5
// input: apps/web/app/(main)/admin/edu/course/audit/page.tsx 49b88fcd62264369736c690bd19f7074170bef8944f23f9b7f6f18db4306888b
// input: apps/web/app/(main)/admin/edu/course/categories/page.tsx 124ee6ad0d66b99dfd538dd411c8dc07c408a94cc254a770504a40ee749a0e26
// input: apps/web/app/(main)/admin/edu/course/chapters/page.tsx a22bfac21970125d6749666990786da3d3d8767ef5d2fd3a23883905df32acd6
// input: apps/web/app/(main)/admin/edu/course/page.tsx a53c24e48f1a1de2a39510667c296a6ab8d81012b0cea8ad2b680f55d68b4dc4
// input: apps/web/app/(main)/admin/edu/course/pay/page.tsx 5ecd6db4c96cae7adf3e5c35c315deff3812b5714a7bca740514ae66ada6b667
// input: apps/web/app/(main)/admin/edu/course/platform-log/page.tsx 98faa0a843d94848a7e838f47b25e4fab6b877e3e6644b93ae52bcff8a5b20d8
// input: apps/web/app/(main)/admin/edu/course/trash/page.tsx 95e2e52f6037ced1b9356259f00162065caa216185b72f52190fc323a65227d1
// input: apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx f629c40dbd0737244ac60b53b5d28d636df57a0821fae20cafe51ed650888551
// input: apps/web/app/(main)/admin/edu/exam/categories/page.tsx a6fef0aabf25aa5ef89bfd88ec71b9ff606b473db015d271bc96d0764e565d66
// input: apps/web/app/(main)/admin/edu/exam/grades/page.tsx 7c77b8985c249fa91c1dfe6e33134a061dcd5c0d48f1d466856847f8082d4655
// input: apps/web/app/(main)/admin/edu/exam/page.tsx 4bab7491887e95e0a8e5ebef0793527d73b60895234b9595f327f5fdb8ab136e
// input: apps/web/app/(main)/admin/edu/exam/papers-manual/page.tsx 34cb55ef4d6e2994c528468df3b0c69d4519da20b27b1ab26a9bd83de60cfa2e
// input: apps/web/app/(main)/admin/edu/exam/papers-random/page.tsx 059e781793a65a1dca1c5cc0ac400e15e70974497239e417d71de67001abe81b
// input: apps/web/app/(main)/admin/edu/exam/papers-template/page.tsx dc2808672f8adea6c4cd5d20cf5411327fba3f6b352e310d11ce9515319b14e1
// input: apps/web/app/(main)/admin/edu/exam/questions/[type]/page.tsx c5c8fa3d65e42ebb2952ae0b71ed59094fddb8a0c1210b97265dd7022896c787
// input: apps/web/app/(main)/admin/edu/exam/questions/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/exam/ranking/page.tsx 7e84df14b397bf80d0401102bf172767f12d9ef4972f44728f0922a34d78893f
// input: apps/web/app/(main)/admin/edu/exam/records/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/finance/invoices/page.tsx 1d17577081a9b94dd79c55464f65d3132efdeb547b5074f2a349a89a0f7b1a21
// input: apps/web/app/(main)/admin/edu/finance/page.tsx f4957aeb520c2e67a8c398162048026764f67a835148851ba4929882b0c8257d
// input: apps/web/app/(main)/admin/edu/finance/statistics/page.tsx 313c8bea46fe5a5c1d5afd8a0b5eeba0aa41c3ab7786ad5ae4059fdc5fa9da8a
// input: apps/web/app/(main)/admin/edu/learn/community/page.tsx 01ddda9e6e8683c1a684f57180bb847e32fd4ebf2cbe14f3fa90251be32ceb16
// input: apps/web/app/(main)/admin/edu/learn/homework/page.tsx 043f52fad24725e3c9d6546a75c39db51695edf2d769e55eabf70dadf37de1cb
// input: apps/web/app/(main)/admin/edu/learn/live/page.tsx 33b8c95b72d3f9dfed74128b149b37c33ef3747e2e4630348af98d69f50915ff
// input: apps/web/app/(main)/admin/edu/learn/maps/page.tsx 5e74f45b6371f1ce61d633e0dad42a87eed788ec4e39332356c813fb8920fca6
// input: apps/web/app/(main)/admin/edu/learn/materials/page.tsx a5e058cb6ded6aae4f6721ede7bec1c44a6c61a95feadf49244f426e225c25ca
// input: apps/web/app/(main)/admin/edu/learn/page.tsx 57077b3c280bb60594681703b32ef1463b1e078545690b6eead342081abef13a
// input: apps/web/app/(main)/admin/edu/learn/plan/page.tsx a516494b06e755636c621b357050c66841e87bf36f2fca4f7efc86259ed1ad68
// input: apps/web/app/(main)/admin/edu/learn/progress/page.tsx bb5cbf2a0c32c7a825b6fe06e00eba8d435527b797e32b24346815fc0ea2cdb5
// input: apps/web/app/(main)/admin/edu/learn/ranking/page.tsx 22231a38e42db20e636ce06a1caeba711fa0186eb99b2bd3cba096e6b61cbb8b
// input: apps/web/app/(main)/admin/edu/learn/recorded/page.tsx 2a8e62d3a276c265e4db61071d5862f21ae3337ffadf366f06ba190e87d4079c
// input: apps/web/app/(main)/admin/edu/learn/records/page.tsx 9b9a8b2e48b35492ea871eb2850276b010269c1dfd69664ffe537fe9361b73bb
// input: apps/web/app/(main)/admin/edu/learn/remind/page.tsx d708b43b7437a1b6a264b7fc48d82e8ce76c9ba3a94fe4b992accc4ebf12e45c
// input: apps/web/app/(main)/admin/edu/learn/signup-batch/page.tsx 7eb2549edcec414d76fc52108204d6b04e4e23b1d020530082745900b34ff245
// input: apps/web/app/(main)/admin/edu/learn/signup-batchlesson/page.tsx a854b82a2b1acc76edcf1cc112708d2231548670732a9055e5166a7706f8d1e0
// input: apps/web/app/(main)/admin/edu/learn/topics/page.tsx b2e577598e95407efbff38a82654ef59fd6988f41a3c9ee90f86550eac44304e
// input: apps/web/app/(main)/admin/edu/organization/page.tsx b919a5968ca60abf8c433f0a1a6376d715d99248a1a0100642d87a5f74ebf6af
// input: apps/web/app/(main)/admin/edu/page.tsx f6bf2a819715a4272601665a5001b62c5e447185452d64d5ce846a73d1a3fe3a
// input: apps/web/app/(main)/admin/edu/platform/page.tsx c55efd3d01fd8ff40f4509945c6cfd9573dfea66417c262a933f0de50723c701
// input: apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx af2da0d2df5cebaf1e6675e7e3298819af70a6fa4e0238257acb040bc1c86d1a
// input: apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx b4744cd69c2421f2a2464944f64f1a3e597667d33e5dc73d5dee0bc17dfeb9b8
// input: apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx aa36649530cf5ef92afc96e37268bc17a33c196b31549ba34af2be9d5f0ba731
// input: apps/web/app/(main)/admin/edu/reports/signup/page.tsx b37ee738e679e384d75d2aaaac04ae9601724c14bb8ac34f365f0e6d85b6fa82
// input: apps/web/app/(main)/admin/edu/student/detail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/student/levels/page.tsx a8f777c412404caee6e8f1aa6228ecf576664e2436628a54842a36a79eb6c2ab
// input: apps/web/app/(main)/admin/edu/student/page.tsx 96d8dbe7e881308ffddf9b9cf6911d87f677f05ada7f7bd23775050ff2b61707
// input: apps/web/app/(main)/admin/edu/teacher/detail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/edu/teacher/page.tsx a91b953e024b71d5afa502e8874b3312f007d430d4bb9ecf46a0553ad5d3e47c
// input: apps/web/app/(main)/admin/edu/teacher/review/page.tsx 1cad21d01334996cb45f82a7ee7eaf31d25d8c68642665c79b42af162d97deef
// input: apps/web/app/(main)/admin/edu/user-platform/page.tsx 9e92ddd2a8aa133457702fbc43ea3239fc693520465b3d08df449cc7250932e4
// input: apps/web/app/(main)/admin/edu/zhs-identity/page.tsx 4bd1b81ffec15d931f6e6f04f4881434aff9af76c2dd87feb1f97f5a56ad6e03
// input: apps/web/app/(main)/admin/error-dashboard/page.tsx edc01e4fb19af6eb375f815ecdb8edc4a21fa5b98603bf935a308677441d860e
// input: apps/web/app/(main)/admin/event-bus-monitor/page.tsx efd85edd76b68a53d3ea9e2af2de11e2ba9b9f2a63d63d26d1fcf1f73c97392e
// input: apps/web/app/(main)/admin/events/page.tsx 426c4a965dc345be65202ce04be3519d6fd4cd8c074d07b15d0665fc7c6a9de4
// input: apps/web/app/(main)/admin/exam-marking/page.tsx 5705c294c384b97772e891184cb4991fcf852a0c0f138b4dadcedd064b26e5b1
// input: apps/web/app/(main)/admin/exam/categories/page.tsx 163ac24e26aa4dcefd23ba2fc6d7ede84c2e149524faf2e92a1e1cdcfdf3b36f
// input: apps/web/app/(main)/admin/exam/page.tsx c17fbde2106303907f3139a30fff39641a9ded4071e956b6cebeadbbdd16a104
// input: apps/web/app/(main)/admin/exam/questions/page.tsx 66edcb2907e55a9a47d1d60a878233400949c085414f803b81c61bf99098e66b
// input: apps/web/app/(main)/admin/exam/records/page.tsx 66edcb2907e55a9a47d1d60a878233400949c085414f803b81c61bf99098e66b
// input: apps/web/app/(main)/admin/exchange-rates/page.tsx 339b2cec9cbd529976487ed01b76538f4db15e030a87d0d0c22e46e76021b852
// input: apps/web/app/(main)/admin/feedbacks/page.tsx 4fad82328b33fa2278aa473c8162705a8574c3da84d65fdbe4812702602b81b3
// input: apps/web/app/(main)/admin/fin-accounting/page.tsx 19d91495c6b4399d431a7ecbb5598599f1e5dad3cfc6df1f6ccb5413a6f8c2ff
// input: apps/web/app/(main)/admin/finance-ai/page.tsx 361e760d45f55e39491f0eb036d4be829382b6e2c4676079898b8546840ec52e
// input: apps/web/app/(main)/admin/gen-apps/reports/page.tsx 5b13c484e88a85aff1e3ff329347822edeaa69099e122cf62eb95047ea11382c
// input: apps/web/app/(main)/admin/gen-ui/ai/page.tsx 9e67dda98ed6b1128d4dbf6e49ced4ee469b9b94228f85a700438fc5219bc7d1
// input: apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx 6de4a113b449f42f0deda0ef4fa8f428f7e51efbeef9792323d5495a434e3c64
// input: apps/web/app/(main)/admin/gen-ui/drift/page.tsx a52c0b57080566d430fe1a110ba178350bfebbc8b297002139dace6cd2d86f2f
// input: apps/web/app/(main)/admin/gen-ui/page.tsx faacb5db9759b450c2d05afd716f646a56bd6c331e2c5f46ad325acae24bf19c
// input: apps/web/app/(main)/admin/gen-ui/preview/page.tsx 50e8a0befe7b2b0ce4c03cd9b1ae50e02e43b2934afa6797327446bc2ffb6291
// input: apps/web/app/(main)/admin/gen/[specId]/page.tsx 51c29344984a7672e1919eb71f1fb42f46ebc0631fe7d21964b2056071cdbd4f
// input: apps/web/app/(main)/admin/github-app/page.tsx d39fce19cc0f920f2ff0b342e5bd5427c08849e625d83164d02f6f17424c83d9
// input: apps/web/app/(main)/admin/gray-release/page.tsx 9c5c20a621aeacf9952fb5a13794b28d5242cec27ca696ddaef205b212708429
// input: apps/web/app/(main)/admin/help/page.tsx eff70194426b19eee76958dfac04d6a1444f2220736d73164af54a4bd1f20eec
// input: apps/web/app/(main)/admin/home-schema/page.tsx 8f09330ccc084bf8605f5c5a5d3f7caa1730d4477308bd882d650dc724836139
// input: apps/web/app/(main)/admin/hr-approval/page.tsx 9e89da81f43dbafbd2f5ab77ce6fc877764984f88a31353816f8b897736f4ee3
// input: apps/web/app/(main)/admin/hr-attendance/page.tsx f0689ed616390efd215ac9010cc9dc2522226ac5a25103bef2bb0ead5d687432
// input: apps/web/app/(main)/admin/hr-data/page.tsx f8c5f4e2fffc9f834619ba16f16c53f03e106b9e38f7cd7eb5912f46dbdf9b99
// input: apps/web/app/(main)/admin/hr-lifecycle/page.tsx ec9e9f50f3a26b781db8760f3000faa9b90d05789b60fcb51369afd2a3ccd441
// input: apps/web/app/(main)/admin/i18n-dashboard/compare/page.tsx 1f05c1624441780b1d6c27c6e372361fa267e4e05f612352d42ca3f4b1433b75
// input: apps/web/app/(main)/admin/i18n-dashboard/missing/page.tsx d88b3b1f70d82a83c1f784a230e00d659b863df1bfa25c8cfaa1646832aa8295
// input: apps/web/app/(main)/admin/i18n-dashboard/page.tsx e3b10d41c8ad7cc21f4b6c86e7604e24d82e04126c1ac0a6b63e795955ce9f6a
// input: apps/web/app/(main)/admin/identity-proportion/page.tsx e8309c9f538e4f36b6e4ae9be45a9c58314b2b452b4ae1a11e74581c8f862039
// input: apps/web/app/(main)/admin/im-channels/page.tsx 186fbc488dcad0bab1a1ad4b7c7ea52355a0dc43c16e5089c65ac6058a17f467
// input: apps/web/app/(main)/admin/integrations/page.tsx 1310972c2dfc51b7706ac6006cc2dc11c59c525a63a7664effeb891664f0ce48
// input: apps/web/app/(main)/admin/invoices/applications/page.tsx 711706ed0aa1ce3acc3ce1a2cabceaf4271b7407607827b1da26b712acb92559
// input: apps/web/app/(main)/admin/invoices/page.tsx 0b77dc0f15772eb9186a77c48b99567863f4901d837af148dfdfff57364cafca
// input: apps/web/app/(main)/admin/invoices/titles/page.tsx 08519222ff8c7d591e570b2a17a44d80dbf6ab55d2f454196d2a80ab1f14ee4b
// input: apps/web/app/(main)/admin/knowledge-rag/page.tsx 3ef1f1569ba6ce631c5fe4dc201b3a150bbfc0c5eaa2776776e68b891c8dd50d
// input: apps/web/app/(main)/admin/learn/categories/page.tsx 131da78d70e6365036373cdb35cd70925d74d95c9650a367163cad532739b823
// input: apps/web/app/(main)/admin/learn/chapters/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/learn/page.tsx 701818f754e8ca93bcbe9f58052a2f7b047e00430e624188494015b56e262c31
// input: apps/web/app/(main)/admin/learn/signups/page.tsx 48267bde5e246da3559e6d4e2ff3bf8741cb4bbc8d856c2ca815fa5b1abb84e6
// input: apps/web/app/(main)/admin/learn/topic/category/page.tsx 6f2699d19639ed79b9740683cce0f4fd485da556c5f820c615b042b23e1a6c63
// input: apps/web/app/(main)/admin/live/categories/page.tsx 0b8e7d7f97b7c44e845098ff1eb5cf0df70f881a5c69f5bdcbce8fe1776d48aa
// input: apps/web/app/(main)/admin/live/lecturers/page.tsx a39b7dcc3b5aa0cab3e2110e13a2a621a848874c3fe4db5ee2a011fabbcb4312
// input: apps/web/app/(main)/admin/live/page.tsx 0dfd40cb9cf7308f9e00154570eafdec38074c244ae191624115805cac29a118
// input: apps/web/app/(main)/admin/login-logs/page.tsx 83cd501f61baf887a8efb60b51daa8ed8a516cf742357681c28973c9df4d4434
// input: apps/web/app/(main)/admin/logs/page.tsx 895f2b0937635b81172f992fe62f638afb88403c8a85bffe983c8fb3fa022422
// input: apps/web/app/(main)/admin/lottery/page.tsx 55dbbac40b103af8bbebff2869456c0542a941461f03a133bd5df16f8d7f6ab1
// input: apps/web/app/(main)/admin/member-groups/page.tsx 6585dd48bbb3894c47b1cf24bf51310d7a94286cb4ec7831ed33e60dd6534296
// input: apps/web/app/(main)/admin/member/blacklist/page.tsx 8fae23cbb0e5dbb85596e69cc917c8bc1d453acfb8d3d33a614e0825aa72b207
// input: apps/web/app/(main)/admin/member/companies/page.tsx db81e84b6405f7218d825c23fc80efe03f8bb4db647dbdb1884049ea409b9868
// input: apps/web/app/(main)/admin/member/company-types/page.tsx 7cf0290e51bb4f58ca95bb6b6419f0abe5bdddc2c3939d62e8af336ab33e09a3
// input: apps/web/app/(main)/admin/member/departments/page.tsx dd5d09e22d531d98008fbcf0b1884610c4e06586bc1453308c232f37eb674886
// input: apps/web/app/(main)/admin/member/logs/page.tsx ab0b0215b011530150d80b20716182251c5eee7bb570ba06970cb7908e634493
// input: apps/web/app/(main)/admin/member/permissions/page.tsx 13fca08e91fb5b4e3e6150e6eaa140ea9d5a1002ac3032e14ca3c5f14705c403
// input: apps/web/app/(main)/admin/member/roles/page.tsx 2f377b20711b124a40df2090646f060461f805c205a6f4da0e37203c9666d2c2
// input: apps/web/app/(main)/admin/member/unaudited/page.tsx 0b10983a213350fb38237a416e07ddf51b6fbf1041481f35ecca1cc2262ce338
// input: apps/web/app/(main)/admin/member/users/page.tsx 2ee7a4fd268cbe8a70896f4c3dcba57ac33d4275aad7a71dd15c383323c27ecf
// input: apps/web/app/(main)/admin/members/levels/page.tsx 66e6f1fa5d739a8c7f3adde008ae03c4a0606fc05fc07d731744b25f51289a24
// input: apps/web/app/(main)/admin/members/page.tsx 5cc874b8ef5a1db2d6e964fdc1ee668f4d64f5295e78857ac921b71d867128bd
// input: apps/web/app/(main)/admin/menu-permission/page.tsx 7dcaa5b68070af38ac9ea91bbfe177f83d3b4b36de5f235296196fe95fd668b9
// input: apps/web/app/(main)/admin/menu/page.tsx 0ab9b5569858abaebab5cb8880a93a3cc88e0eaca5ef20e83cb503cae55eb3f6
// input: apps/web/app/(main)/admin/message-overview/page.tsx a1983602b36ce71df37ba779b30499ae1d154b268c4522aa57d7a4cc79aac3a4
// input: apps/web/app/(main)/admin/message-templates/page.tsx 23b17a21ee1171711b3e16dd0c486e87ee0789bac3aa489828508e707bd5149f
// input: apps/web/app/(main)/admin/meta-learner/page.tsx d2f11eba63f4ad09982d5a578c28555a5637e2b3924f558a04f00b7efa49d757
// input: apps/web/app/(main)/admin/mobile-adapter/page.tsx 3cb10e33d92f3b36e7226111ed72a78966819e95dc446bdd95a2e43f16648d2f
// input: apps/web/app/(main)/admin/model-pricing-console/page.tsx 4136e3dbe777f342df0e2b722b4f3840dc990d8259ed3843f9e6e34370959fd0
// input: apps/web/app/(main)/admin/model-pricing/page.tsx 2a710ef4a58040c5c2fccd578e53bb668bebfc5779b26146894826bf6825fba7
// input: apps/web/app/(main)/admin/monetization/page.tsx e119d0fb397c0804cc3b5db99672808c3160f548691eec98e9db8215fba59c36
// input: apps/web/app/(main)/admin/monitor/alerts/page.tsx d37aedd862057efd75cd446558a24ed6f31028bb187a5b00112e0823669f0e82
// input: apps/web/app/(main)/admin/monitor/dashboard/page.tsx 4d40e008b73375e79d42e76f737affeb62ab0c255d0e1ddfa61b6f60948c180e
// input: apps/web/app/(main)/admin/monitor/funnel/page.tsx 199522f4ac580a6f4f0d3fa34605a19f3528568f821eb3d53bf02852afceb983
// input: apps/web/app/(main)/admin/monitor/panels/page.tsx 4e0311a479366d9ab4a7a66751fa0450a3a64c0cd6756d7f6b0e84e43868639f
// input: apps/web/app/(main)/admin/monitor/wallboard/page.tsx a2b146104b1f653bff74c427ce3e46b8f443c889e2cb6a4c427a8cd7205ae01e
// input: apps/web/app/(main)/admin/monitoring-dashboard/page.tsx dc2f568f889f4664f578ca8a2a3e39afad0876cd8547b56b0faa8e47e4c45e8e
// input: apps/web/app/(main)/admin/news/categories/page.tsx e9ec5a4b82ac0e9685832b64e0448d6be2477434bef8e28bfaba089f298b9065
// input: apps/web/app/(main)/admin/news/page.tsx 7cbbd8612b8916946d46d8caf7ae44a30d18774ff763aab88a9b6c1655c0b064
// input: apps/web/app/(main)/admin/notification-channels/page.tsx 2d95f80890963a11bcc95204279f5f803f9586c0b73ed5061992f0442cdf56f2
// input: apps/web/app/(main)/admin/notification-dispatch/page.tsx bfbfc2c33201bcf2de1f44207883148a13c8e239cb7ac60cbe4714227b4e0c80
// input: apps/web/app/(main)/admin/notification-logs/page.tsx cf8da82061dcbb20b9e0835afe5a0a2f5a616f91760bbb3bdeca1ee344f866a1
// input: apps/web/app/(main)/admin/notification-preferences/page.tsx b1dda24332b4e81f6066db7c2697de81fc248558090ad755ba0dd0729f41fabf
// input: apps/web/app/(main)/admin/oauth-apps/page.tsx 972060269ac7af5912a465022ae3446de8525d1878bfbb9d58c3ad9d48fb7361
// input: apps/web/app/(main)/admin/oauth-audit-dashboard/page.tsx 5e6966aa2c11ddaca1eb5b0bf6d0e1b9929ab370f0ef569ded6826974be26e98
// input: apps/web/app/(main)/admin/oauth/apps/page.tsx e6a751d5ef33e54ddd98c045eb5ce2888340e03e9d1024a31cb2f18a506ef53b
// input: apps/web/app/(main)/admin/oauth/audit/page.tsx 65f9c475c1caea35fe7b4d9b1ef15ce55fa2923bd9a753111337d1ef62426cab
// input: apps/web/app/(main)/admin/oauth/tokens/page.tsx 2c36c4187a8386d67076d099fe10a1b4084d74fcc94df85845c15c247668ae2e
// input: apps/web/app/(main)/admin/online-users/page.tsx af17521f298a1adeee812e2e74b16fd7dfd0f9f4bdb220a39fb57958b2c24b66
// input: apps/web/app/(main)/admin/operlog/page.tsx e1e1a0837b9581914aeeae63da4c8af3b2714a7f2359d1633f022e73ebb867a8
// input: apps/web/app/(main)/admin/orders/page.tsx e8cafc35ee0b40c8a114ddf6ec2f88cd508e7e8b4c3b1f9f75677a2e3b249b34
// input: apps/web/app/(main)/admin/org-governance/page.tsx 899d9fee4542ddd10d73d0dcb5b1ada55f905f28f2ff8c2c67714ac1d6a7f216
// input: apps/web/app/(main)/admin/oss-config/page.tsx 0c31d004b060119c940f52b5c6e96be3222ac275ba16ddd91e911039dc5bf577
// input: apps/web/app/(main)/admin/oss/files/page.tsx 7a9e688779b35f6f430da0eebacd4a2e1c1546dc669373da0c167de2042731e7
// input: apps/web/app/(main)/admin/oss/page.tsx a4099f971b9efa8efaa2c82c23e715d7200839cd1ab4ac59335a3e09d1841011
// input: apps/web/app/(main)/admin/page.tsx d06b47b76f357b7793b46765028c047c0f7fed0e46761299c05066f2c97c00ac
// input: apps/web/app/(main)/admin/performance-dashboard/page.tsx c0263d3e0af264af747e37334c0e858f04ada9df2a76a20ffb98fb9bb84efe6e
// input: apps/web/app/(main)/admin/permissions/page.tsx c9a5638cb1002713a446d5884c551c0cba798e0921aa10e1595663280eff4a16
// input: apps/web/app/(main)/admin/plugins-stats/page.tsx 7f28e14c072d122564a14a1bbbbce94362048425c00258023c16b8fc2a396cca
// input: apps/web/app/(main)/admin/point/page.tsx da1ef76c63e03767550839fee6121d3991ed92610c88c472f5f273e739aca2e6
// input: apps/web/app/(main)/admin/point/records/page.tsx 7a33c3cc44df55d49631b849ad1034d821e7b5bbf3846b2836019b019a96f4cb
// input: apps/web/app/(main)/admin/point/rules/page.tsx 90ec9ca6120baa9e6417bcdeb84b0de6b735d9ceaf78405f79bd66b3a1189aa3
// input: apps/web/app/(main)/admin/points-mall/page.tsx d59dfb52d558da344fd5f5f12985bd96cd9bfe836c088adc7535d1b74353a6f5
// input: apps/web/app/(main)/admin/post/page.tsx fe6ddca50ce97a68142c06fd59684a99e631051967444e675c3746b1e877c625
// input: apps/web/app/(main)/admin/private-letters/page.tsx 7ef31ad96646e3436b285d076aae1d2446f096ac36c13a7939bad9d5100ace1f
// input: apps/web/app/(main)/admin/product-identity/page.tsx c4715073a33e9d3e6f5a29b08054c53c0ee2a3f9abfb241a8509b0b86e9268e5
// input: apps/web/app/(main)/admin/projects/page.tsx fc1cea7c35070ad15d0a2eb7cf894abff8f078b570be2eadfa174c3130bde6cf
// input: apps/web/app/(main)/admin/promotion-rule/page.tsx 63fe795da521f5c82758633be64f8d223e43c634d213af7ee34e4f15c3b1f18f
// input: apps/web/app/(main)/admin/providers-health/page.tsx 392636dbe4b624bf4db54d60e0e8ff0acab9adb0cad2a3388ea9eae31d528393
// input: apps/web/app/(main)/admin/realname-audit/page.tsx 5805331067f664f5fadfb8a6fbe80075c5cc27702ba10f67373be3e3029beedf
// input: apps/web/app/(main)/admin/recommendation-config/page.tsx 9d95671d972c3398c61f84c41e74a32ddcba7d5e26071a752488f8b485479534
// input: apps/web/app/(main)/admin/redis-monitor/page.tsx 96b87a8be66229d28b1a4e3c2c0fac0d45e02df8a9390bbec4e5974782cc74d5
// input: apps/web/app/(main)/admin/refund/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/refund/page.tsx c66f142d62639033e091f15725a04d35446f56b541cead40482cbe733f142902
// input: apps/web/app/(main)/admin/relay-param-ops/page.tsx 2e328a684a7565b89ee506011384f602901376ba0f484cb34ae66c75e7af6170
// input: apps/web/app/(main)/admin/relay/account-pool/page.tsx b74b24734c9a761ab1842d1e94221818334f8c010e98f915891e3f5c519b7f75
// input: apps/web/app/(main)/admin/relay/account-proxy/page.tsx 9dd13197b47e31f15355980d9d9ed31e95999d360e5646064e6ce00e053e3501
// input: apps/web/app/(main)/admin/relay/alert-rules/page.tsx fedc05b330b5a0f92bb81fccd737c8532e80cd23c9cb7ef72eee20a8e3312040
// input: apps/web/app/(main)/admin/relay/auth-sessions/page.tsx 291f5a16c7af77f927414f2f1b96e9f78b10cf4846fe332dd0852e45dfa521da
// input: apps/web/app/(main)/admin/relay/capacity/page.tsx 699379209d2336dd76fc7514469e4a65c821746035af03f46397d644c0f90ca2
// input: apps/web/app/(main)/admin/relay/channels/page.tsx 20fb63eded036a46db22717fd0eeaa79b0f904a16af53a968cbecf8fa914cc6f
// input: apps/web/app/(main)/admin/relay/data-management/page.tsx cdf06bd253df536c0898d124f5a145e46795dc3c9c5a70eebddb7477c46e8614
// input: apps/web/app/(main)/admin/relay/discovery/page.tsx 541791587acc9f6642cb7f5421c246e72f45b847abb0d5e5f5a0d249995bbf0b
// input: apps/web/app/(main)/admin/relay/enterprise/page.tsx 735e27f81b2bc80056bf8eca0fc5c33a9f98ac76f85d840a6a3cab02665eb09d
// input: apps/web/app/(main)/admin/relay/error-rules/page.tsx 567257efce45d8cfb6ecb6c6971bb1e9b43f97bf313254cdbab33ebf1f951342
// input: apps/web/app/(main)/admin/relay/insights/page.tsx fea883021b5169d03230839095634c0ca0835ac653abe2292ec05f30604ccd45
// input: apps/web/app/(main)/admin/relay/key-pool/page.tsx 47ee41a660e43461653291d148e2dacd59ebb857ab8cdc9052cb245364970443
// input: apps/web/app/(main)/admin/relay/key-scheduling/page.tsx 1a798fa9d6202053e12804847f3d14bba52dba0254019bc12718dcf350801860
// input: apps/web/app/(main)/admin/relay/logs/page.tsx 04945d72ebd9241eb3108fac758b2376b69a6ee26b8fca499a034c084c6fbca6
// input: apps/web/app/(main)/admin/relay/models/page.tsx 668cca4dee79c53dc55bb72b3460d3092da47f9343028030cbd11cab4d5b7625
// input: apps/web/app/(main)/admin/relay/overview/page.tsx 4760d5cf4e0ae2eac3905e6a2bfc19b9f9e2c2f6cfd1e268679c544e499f8f1c
// input: apps/web/app/(main)/admin/relay/page.tsx 4c51a4cd30860c5df88f3d4a7d0a24446b370a2975e3bdf3cadd856fcd21ac5d
// input: apps/web/app/(main)/admin/relay/peak-pricing/page.tsx 05543b07fabe2f32623047ee973776c0a177b185a5fdec5f85f9a67f0bc8d4e6
// input: apps/web/app/(main)/admin/relay/plugins/page.tsx 86ebc612264f4a017e2fa1097dbdbc89d27f9ec47b1367fc293d15f6f8071472
// input: apps/web/app/(main)/admin/relay/prompt-audit/page.tsx 92898675f8bbe9bb37a344c9a34a5c94ff24042fffdc23b4ac21aad044d8e048
// input: apps/web/app/(main)/admin/relay/tasks/page.tsx 22ba5b4204f04781559f704f74736f40fd47e1a567ef50fd752fa2db09e02a2f
// input: apps/web/app/(main)/admin/relay/user-attributes/page.tsx e3c4ec97bdbbefcae8f386da86dabc3a3388b0a1941ec7f921ed325d8219cb89
// input: apps/web/app/(main)/admin/resource-product/page.tsx 899b58f7e6543b0362eac435203e63f3e3eddc24313bb5bacb62492c45c13b39
// input: apps/web/app/(main)/admin/resource-tag/page.tsx f17a5c0181c7e37a1cdbf69445c82734771beba343b5d96aa19b0995e10fea7a
// input: apps/web/app/(main)/admin/resources/categories/page.tsx 6df298a7d1066c67d0be068771bef41bf1931e5e04c27b9c1d0a73cc59ba2d51
// input: apps/web/app/(main)/admin/resources/page.tsx fc88237e52339c9856338ff158ef0b083ed578d34832848f9949a59e704716f8
// input: apps/web/app/(main)/admin/resources/product-categories/page.tsx 794a8ccb013c9d01740fd0578a506bacb8cc8d0a37f8b8aeda4a2e7a82f0a8d6
// input: apps/web/app/(main)/admin/resources/products/page.tsx 147883e14a9d3d33745b8e0b7bbc809853eb5a532b6f897a930031570b1c1db4
// input: apps/web/app/(main)/admin/resources/tags/page.tsx 82ea76e95d1945eb1b3786fec19df5c15fcbfae9340370bd3e2496f9d11163f4
// input: apps/web/app/(main)/admin/revenue-stat/page.tsx 48392ae897ddb60019755a33def691ef7cd345112391e7d5f66c09574e016b84
// input: apps/web/app/(main)/admin/roles/auth-user/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/roles/page.tsx 1a8f31aeed9dc6c739be3f5e3f115efa4507002646fac94da1c6f57ff2fb68b7
// input: apps/web/app/(main)/admin/roles/select-user/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/saas/[slug]/backups/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/admin/saas/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/admin/saas/certificates/page.tsx e2bc8bb0d93e89a6d53bb542f27126e5d83b799adcd5e24f9aadba1ca0c503e5
// input: apps/web/app/(main)/admin/saas/metrics/page.tsx cc41c7169b2e4279b9c37c28270ec95ae4e250d97576abac18fe27fe4c5cda86
// input: apps/web/app/(main)/admin/saas/page.tsx 72676eb5a6930681b3cb46e4826610f8bdeab0bdaebdbe6c3ea9a34369bd32d8
// input: apps/web/app/(main)/admin/schedule/logs/page.tsx 64c23e4dd9cf4660571c593df78f49725b57fef16df54ab1ce58867d07b3addd
// input: apps/web/app/(main)/admin/schedule/page.tsx bebe93930e3d419864710efc22e5f7cfa8beb821320d0832d7bf43eea63bf12b
// input: apps/web/app/(main)/admin/search-hot-words/page.tsx aecbf29f525735b6290b4e413ba54b9c32fc860d6d7a1295f9438d19655db637
// input: apps/web/app/(main)/admin/security/anomalies/page.tsx bd31abc4e76edf6de2d15df0039451e6f582930b79a1cc0e653e8ebfa420755e
// input: apps/web/app/(main)/admin/security/ip-reputation/page.tsx 54cc085bf5f6aa2278058e7bfca3ca60f7543cda537d9eb628b7f85a53443d61
// input: apps/web/app/(main)/admin/security/threat-dashboard/page.tsx de510b4fff4a2621ac9ee53aafd66dd7d74f6d1d807e4aba43714b59230820e5
// input: apps/web/app/(main)/admin/sensitive-word/page.tsx 30bb234526e25288c478e237d256821a92a8706789997ad20c2d080079092c9c
// input: apps/web/app/(main)/admin/sensitive-words/page.tsx 5d8bee99c14750646b47b0a164e99c2779077b740a8f194ae382762968f77b84
// input: apps/web/app/(main)/admin/shop/funds/page.tsx cfdd6b3c0d9cd14060c57207ae86c644e0baeaad46b43a2324531e55d7303976
// input: apps/web/app/(main)/admin/shop/payments/page.tsx 350e10e41ef71ddfb4a88d65fb48e2b42ad2dcd51f2f9376453694b3cf8cb7b9
// input: apps/web/app/(main)/admin/shop/products/page.tsx 9166825f023902f6d77116bb1fcfd1a113d039cf49b7b82e883da786c228f50a
// input: apps/web/app/(main)/admin/shop/withdrawals/page.tsx 432f6fa4f9225fc0b2ffd4011f9cefd621fc336d0b80fe985ed3d1cbf0679781
// input: apps/web/app/(main)/admin/signin-rule/page.tsx 2f5a9bc8e821ff20cf81d55fb1aab521130d278a7a0955c293f8818e0009601e
// input: apps/web/app/(main)/admin/site-map/page.tsx 98406506ffa290cd3b4227d4ead0daf25172da9b3ffb442b7b7846d69e3304d5
// input: apps/web/app/(main)/admin/skill-batch/page.tsx b0e98fc6f14eecfe27c9eb6162987309c415a18d86811a047dd2e7e4a93e4975
// input: apps/web/app/(main)/admin/skill-categories/page.tsx 1d38feda1ed53edd28b29deed17baf994378c9a987228805b6bce86175336c98
// input: apps/web/app/(main)/admin/skill-market/page.tsx a8d1b7916d003f9977dec2d7b313315d0b48a8776f8da068bdd8135f6307d609
// input: apps/web/app/(main)/admin/skill-stats/page.tsx 991e25cff285e901c0c8bbabb82af26832e6570b578daf67686f407f320d8c51
// input: apps/web/app/(main)/admin/skill-versions/page.tsx 2f508287b80cc679d5b7287b5f734724f51c677398981bd2efc36486f6738ace
// input: apps/web/app/(main)/admin/skills/page.tsx ec133e44c28944baa809162c2c651d88b608a99ea26ae0c2e43e64775b718323
// input: apps/web/app/(main)/admin/sms-receive/page.tsx 207029fea605c2ced805f32f308a7601b4f30106b835feb8cb724a0297c6bf17
// input: apps/web/app/(main)/admin/sms/operations/page.tsx b8f3a6d37aca3a061361b806eaf5f80b7e29dff3157d283663f726a79356ca8a
// input: apps/web/app/(main)/admin/sms/page.tsx 864ee6600973a9e9c25e2db337bbe73cda8051e686b3ce1ff492c3a914ee93ad
// input: apps/web/app/(main)/admin/statistics/page.tsx 4dce3da16b8dfe4fa96cf2086195ac30eb1588c04e30a2ecf44d9224336182e5
// input: apps/web/app/(main)/admin/system/login-logs/page.tsx 3df3d9fd7857a1fd0a63527c98465f27ec9c8d9f9eac3304860a148c6c018b49
// input: apps/web/app/(main)/admin/system/monitor/page.tsx 142fd8f1843da6ce520b1b689f6f368656d61f73089669734d14ea3f132d0e93
// input: apps/web/app/(main)/admin/system/operation-logs/page.tsx 4bb8de75a1da8aa5dd5057594a1a0ab26ffbf194b16d1a9d357bb931103b186e
// input: apps/web/app/(main)/admin/system/tasks/log/page.tsx 6b9a1614acc596b418da36906a9a8f1e7656b409c5c5f05d025f6419e98dc49e
// input: apps/web/app/(main)/admin/system/tasks/page.tsx 8b652464d05877db6a3cb29c999a7ffc9847f2dfd96d536d3e338a0ef9b704e4
// input: apps/web/app/(main)/admin/tags/page.tsx cca2875bd369eb5f5c3d9cce2e0f89316b41f729d01a8d95523cd45595fb8f8e
// input: apps/web/app/(main)/admin/task-developer/page.tsx d9083d61fa1b397fa507b4bde1e190be779e96a49c67f47ca00d55d192118d2f
// input: apps/web/app/(main)/admin/tax/page.tsx 2e0b447fdc7be25bd448bb318a4b037c1a528ac6d6481ec6c06f14f42ee96e9d
// input: apps/web/app/(main)/admin/theme/assets/page.tsx 70914d1921c29546976ef1abea7b18ef727af3f66c34b85a40e2be64d33bb30b
// input: apps/web/app/(main)/admin/theme/colors/page.tsx 89ac6050c21933fb09b3cc768a6914a9f2bf41aa545383184be85a6c849d5781
// input: apps/web/app/(main)/admin/theme/create/page.tsx db88195a44a4ed8ebddb55a018e20baa682519a3df42b2a5d5d03222d5dfb11e
// input: apps/web/app/(main)/admin/theme/dark-mode/page.tsx a0fc78f627c9633fda7351f9bcb122999243ca52b161f768048455b52aa07c9d
// input: apps/web/app/(main)/admin/theme/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/admin/theme/export/page.tsx 363d5a55a91db1223efe96613e5069844b5eb89b4a7fccd56ac4ca533ed1d0d7
// input: apps/web/app/(main)/admin/theme/fonts/page.tsx e5340ac8684e3085ca37a5ed0405c3dc5206766541ff53f6993c81829c7f3d37
// input: apps/web/app/(main)/admin/theme/page.tsx ec537656e116963f3602c7ee1d3f6bd0256af5e36cd6ea47e703090f8d80d8a3
// input: apps/web/app/(main)/admin/theme/presets/page.tsx 2fbf7fdc2a1fbe87110eef713c2ab38501a961c2677660eeb65e99ed643e17f2
// input: apps/web/app/(main)/admin/ticket-reply/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/admin/ticket/page.tsx 44e70d33787404d1fda88132741740fbd13be2d16f55b85e61edad1c2e31cc43
// input: apps/web/app/(main)/admin/tool/gen/page.tsx a24fa60ee03da79669e2bbbe9cf13e4e42c4b14770744dcaa435812266b69519
// input: apps/web/app/(main)/admin/topup-config/page.tsx 2958a0c095cdaa1e5e474b0e5ea45212a6ae362cd45d1bcf404061a7b408836f
// input: apps/web/app/(main)/admin/unauthorized/page.tsx ba29a05da12263fe194cc5b6f04ea69e0db53cb40fa473965aa0adb96c9ebc09
// input: apps/web/app/(main)/admin/user-agent-audio/page.tsx 364bdfbf1b3beced21f7d7c9d39950313b64c1908718d1cfc49f7ccad198f425
// input: apps/web/app/(main)/admin/user-agent-context/page.tsx 432d666c5ff26dea99966a012adcd334d8338ab9b48fe7feef538f2b3ea612f7
// input: apps/web/app/(main)/admin/user-agent-image/page.tsx a3d493d05ebec6c7bc8e9997b56f241f9c0237da8b81d8f105d8f6eb7515e74c
// input: apps/web/app/(main)/admin/user-center/page.tsx 246db18e45af5e4e9afc2de2a8259a76301da885e1aec649d81c86315ca8ddd6
// input: apps/web/app/(main)/admin/user-margin/page.tsx 5f820435a7c79a5208e52f12c631e8bd42e0008d4f9bf2603f10fe80e1ce56a1
// input: apps/web/app/(main)/admin/user-stat/page.tsx 118c2fb873342ba161e06763e86a505a923f14cf413e96bc6798e9588cdcd39d
// input: apps/web/app/(main)/admin/users/page.tsx b45fa0151e9fe5db14fc1e0090510c5deac543b2f9025928eb55631c58ce2852
// input: apps/web/app/(main)/admin/video-logs/page.tsx d914ef6689e8fe53a1804f8d0c71c77c12147bd67b642218b0f481a55ba37778
// input: apps/web/app/(main)/admin/vip-enterprise-leads/page.tsx c767ddc8b57eb7203eb268ee86ef71efc4bf9c46da7f6910a1a813fc2a299b3d
// input: apps/web/app/(main)/admin/vip-funnel/page.tsx a2e2880fb0fd51d55beb245caa28c3ca236e3d38ae245562ece439202143a575
// input: apps/web/app/(main)/admin/visit-tracking/page.tsx 5d9e767b4ea15d252e5898bf915e45477f916a2296856b74e6023e83e3550d8d
// input: apps/web/app/(main)/admin/visit-trend/page.tsx a4382394fe0dd9e96e2a0e26131fba309a2e8b559770261e9b660696045a0bbc
// input: apps/web/app/(main)/admin/wallet/page.tsx bf6990fe6881175b7f448721c6d3c6069a777cd3d94be6e103da88636ecb617b
// input: apps/web/app/(main)/admin/wechat-hub/page.tsx 83b71c39acc048a06165b74a7735c5ac2e50047fea4252db12d2e7634955cffd
// input: apps/web/app/(main)/admin/withdrawal/page.tsx 63035106fd1fe0c3df97a8c1fe5eea8b2e9f796be985271d4f89e49063016060
// input: apps/web/app/(main)/admin/workflows/page.tsx f7e58a661e0e06ea63556f51e08ec30133be0f31f194f3b1e8e08331990b7e7d
// input: apps/web/app/(main)/admin/zhs-activity/page.tsx 0f948992d3b98089878e876c14d0475be8dc49a4bc17484d9c80afcdfc912d7f
// input: apps/web/app/(main)/admin/zhs-agent/page.tsx c0f6751f462a6057d56d32cb088d09c6c612c3055daa8d33fc64f0c8bfa7cdc5
// input: apps/web/app/(main)/admin/zhs-user/page.tsx 1fab3a8a923fb6ce38eb43a108eb669d252c50a4b6db3d28a5a45d0fe5fca1d6
// input: apps/web/app/(main)/agent-canvas/page.tsx 1b33f7ec304881b404c28d68d8c69b41e41d60d3866828ff2c9c2fbe7decb232
// input: apps/web/app/(main)/agent-kanban/page.tsx 407708aa64c2e3312a29b075597f5186a32517d3c250659b2a5c20e08839af12
// input: apps/web/app/(main)/agent-plan/page.tsx b9bfb43736fa7955ec0aef8ff68c5bf1122fd3eedbe520f3e5adac1361974473
// input: apps/web/app/(main)/agent-plan/progress/page.tsx 36710f7abda53c0ee11281db5d0cd764c11c1e9fd2092e655a602683c462d92d
// input: apps/web/app/(main)/agent-runtime/page.tsx b4e8e69179f2a31b445489e4f85bdacb1722781a1abc74a86a89e5e6029ba183
// input: apps/web/app/(main)/agent-step-recorder/page.tsx 1f5b303ba91b84936938b178d5932e339b31d4ac3d9f9d56a930590ab728ba96
// input: apps/web/app/(main)/agent-teams/page.tsx 0231abbb8a7b3aa20f122796c6b31fd75348d01cf2ffb566eac49ece07854075
// input: apps/web/app/(main)/agent-timeline/page.tsx a8c08ab16ac167de3fc897b02760941b9e3060f6a3d3f568f4948b81c83006ce
// input: apps/web/app/(main)/agent-workbench/page.tsx 51f9f17d34a035abd62b3d1a2393c1c720ad2f6d346a4cfb21e5defaa082468e
// input: apps/web/app/(main)/agents/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/agents/categories/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/agents/categories/page.tsx 9cd128df698c0bd8d2830e43005c9f549211200917a43af8d6fe114531dc8ae5
// input: apps/web/app/(main)/agents/create/page.tsx 04c683a25082617c379f57471e650b4e9a271bad756b219a454992305a747c72
// input: apps/web/app/(main)/agents/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/agents/featured/page.tsx 7204906b403ada460b41825bfa8e7a828e497d73de7368d41fa7c8ca24d6661e
// input: apps/web/app/(main)/agents/my/page.tsx f21eee8f5e612f3367d68525575b4fae54f608eb72e88f47ec40e139b822c9d4
// input: apps/web/app/(main)/agents/page.tsx 71db76f2fd7ae1d5c358cf3173ed1e935bc114b29e500a3212422f7c7290e9bb
// input: apps/web/app/(main)/agents/stats/page.tsx 2be7e0863b31dbe5a1d15c9186f8fdb3c0ed6e08545e6967eaa9b8bdc35ca40b
// input: apps/web/app/(main)/agreement/[type]/page.tsx 29a3ab633da2d39704e3ffb8ed3108361bbc1dd3c79ee654c6619e23ca0bb01e
// input: apps/web/app/(main)/agreement/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/ai-career/page.tsx 4b82424b9c16a009c6f36f2856907c28c0c385d83201fb146afe5ecfe6fb8162
// input: apps/web/app/(main)/ai-generation/page.tsx a910eeb39c53b9c6c3280ba8cda7662d1d9814e8b7541e57754142faa28a2dbd
// input: apps/web/app/(main)/ai-generation/video-tasks/page.tsx d7e7e599be959478c5cd397e5c0f67aeb2498848a4ab5bd59c8a23a747f6a9b4
// input: apps/web/app/(main)/ai-news/page.tsx 861462151bb1823d1384477b7ee193a95e634bb9a974453965d12bcad687f32b
// input: apps/web/app/(main)/ai-skills/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/ai-skills/page.tsx 84e608aed20bceae83d3bd6e3a54da8967657bff065bf6a4091fe87692ec8e7b
// input: apps/web/app/(main)/ai-world/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/ai-world/create/page.tsx 17b780047e06eca46fba10006be03fb91e28ad9db31249f1839652e11ca7735f
// input: apps/web/app/(main)/ai-world/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/ai-world/favorites/page.tsx ed6b211becfebcba8c65faac8aa1de561bb4cb51aa4f31d67ae2f9828edd6aac
// input: apps/web/app/(main)/ai-world/history/page.tsx 0fa387c652411bb3c8b8b3ae03be71a5a2caaa66f64fb7ef904e9285bff18003
// input: apps/web/app/(main)/ai-world/page.tsx 034ae4047af6f444b0ac0b46a9b3c9e70d4921494040a5b91a24ef720d149000
// input: apps/web/app/(main)/ai-world/share/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/all/page.tsx 21b3045e265b8c0a189e521cf3dfdf3804ed3aadfa1434da4ab1067c2e04b76f
// input: apps/web/app/(main)/announcements/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/announcements/page.tsx 7ffb0243534e39873b1c63bfd524a9a78ac0a0ae52cf5df92b8f3fcbf9d4a28d
// input: apps/web/app/(main)/api-test/page.tsx 40c4f0e8a9af80398e1ce7194a07cac51dd0ac9481ecc929d1bb4be9080bd8a0
// input: apps/web/app/(main)/app-permissions/page.tsx 2c545a93b76c0a231440ba9d43ac6df057141d2d5a65d84d24fda2960df77915
// input: apps/web/app/(main)/app-square/authors/[userId]/page.tsx 72b0194f337be5c3c41fa5b40737bcb37273ab190a1deaec154bda3cd81d52e0
// input: apps/web/app/(main)/app-square/page.tsx 2ce2f1dc8a168607056ec7091c058dfbaf26b18e270e9d39e43e4d275e4f18ee
// input: apps/web/app/(main)/apps/[appId]/[[...pagePath]]/page.tsx 51e6441077a94791443a15ce0ee99a55d93473eb09ba98b3863723e63709cc68
// input: apps/web/app/(main)/apps/[appId]/data/[collectionKey]/page.tsx 8da8c36e7c203f3f26b22c62ebaa55a0655cc13a84171a63400ded466c3ffc08
// input: apps/web/app/(main)/apps/[appId]/settings/page.tsx 2ea874370d8dfd3dd39488b7c12498176184a924d660e39ff6c2fa8aeb3a18d8
// input: apps/web/app/(main)/apps/page.tsx fc8eba0d70ce8f81a07b56f2def3887c015b5d09281379f422614cad9335b44d
// input: apps/web/app/(main)/article/page.tsx 3be8cc21f72dd604fb3eb6600b920077394f24997281f4444f6ea429ac8dd74d
// input: apps/web/app/(main)/articles/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/articles/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/articles/hot/page.tsx fe88cfc414cc1df01d5483ad3fa62af155c27157f47562a5828e43d1ee82fc89
// input: apps/web/app/(main)/articles/page.tsx 52d3c0a836d8d55f4d8b477063d55401313cb0179528af9e69ec973da97b3d4b
// input: apps/web/app/(main)/artifacts/page.tsx 4c46e346d1244aef54ab5c90fbd97bb05af9ac9cf9854488b3656ba0d1460a39
// input: apps/web/app/(main)/ask/page.tsx 78a7b752303eaca2fbdc8d28229eb7f3def29c9cf10b8c15119d06d5d05301d2
// input: apps/web/app/(main)/asks/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/asks/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/asks/edit/page.tsx bce551f4905115a2657746b7280e0993a183d6eaffe18c89b06136bbf1bf465a
// input: apps/web/app/(main)/asks/page.tsx 1c9d4df95e8354dcdf2f044b7affadeb88f2e50f921659683becb115f155cee1
// input: apps/web/app/(main)/assets/page.tsx c087911b9f18b040448fe29b242dfdf6848d8d80fb63bf27054b0bbf403623a3
// input: apps/web/app/(main)/automations/page.tsx 579d2e1d0248c88a39c7c170a5e7738828a4a0abd7882a524405801f27f65f46
// input: apps/web/app/(main)/available-channels/page.tsx d0f2f3006c18ddbf8bf97b97786b224e4c3135e7f33d9642a33df88d92c92eae
// input: apps/web/app/(main)/bi-dashboard/page.tsx bfb71d4ad1a61ba8d705b0355c6948aec717bb5228ca8897209c98f5386988c2
// input: apps/web/app/(main)/blog/[slug]/page.tsx 725ce6d283a00d30c6ed672131357f1ed75edd0638adfcfecd4b28b0dbf39266
// input: apps/web/app/(main)/blog/page.tsx 0808b1135fa39b6aff9bb68c0f4ded65ee43415683ea55f5e1c763d93f67b50a
// input: apps/web/app/(main)/boot-status/page.tsx f96ed65b930a9ce34801c3b101b8adb9e592fb6a331e367fe0e59544d3700f66
// input: apps/web/app/(main)/business-card/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/business-card/favorites/page.tsx 453ae143bb7a195613ae16bc7f3051b9518535c86a39e6b11c01a2f47c50639d
// input: apps/web/app/(main)/business-card/page.tsx 2c24ed5925b9e26979b4111fd4048def1a93d4c63d242f7b40ac752169bfc2f8
// input: apps/web/app/(main)/business-card/share/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/business-license/page.tsx beae9a12be3ab85651d49897d061f069ce0a8c5aeeef943febb5c289fda5f603
// input: apps/web/app/(main)/capabilities/page.tsx 552dc2bdcbde10f12fdcd5314855deb0572235ca89a39153b3f118697b7929be
// input: apps/web/app/(main)/capability-apps/[id]/page.tsx a9b16b439a0d9227f3391b8c7929f6be4118d06f25a8930be5afaf8b58e5d841
// input: apps/web/app/(main)/capability-market/page.tsx 9e89193db363da5deaf464c9761bc0492a1b267424452762a75f8d6ec65df25a
// input: apps/web/app/(main)/carte/page.tsx 02ee452184df03eae7e5717e5ea8a64ad36ca17a6dde15b055ce282150673624
// input: apps/web/app/(main)/certificate/[id]/page.tsx 5dcc5b5105320a0545f6b5cee21fa59b7e585f99d35b43760a431322aff0dae0
// input: apps/web/app/(main)/certificate/download/page.tsx 4f9ce9fbf04399e1f24772bd36424c57fcbe2229a3fcf4bb99b1594d0b42970d
// input: apps/web/app/(main)/certificate/page.tsx 3e6b9961ae96c8315007d9aa35fe4dc023e4c8461ae154d3b864e09a57643c00
// input: apps/web/app/(main)/certificate/verify/page.tsx 3a76a90b9ea291c222719062f2de98362560918faa89652307bdfd6c153a67be
// input: apps/web/app/(main)/channel-status/page.tsx cd96a600eeba925827c9f73793fb4458e3585216ee01365efaf23e47378b5319
// input: apps/web/app/(main)/chat/favorites/page.tsx 0abc78ad901d884d13db4677ae68f0fc9a378daf45aaeba24e076eded10084e7
// input: apps/web/app/(main)/chat/history/page.tsx ab6857a98d71aefb7300994a20398579b75a1b37d4897a576592d274ff85d115
// input: apps/web/app/(main)/chat/page.tsx e2dad6a7d3bf7a54d8b4e1a621d21c825780fffb38b5602c7a03f0292e33583c
// input: apps/web/app/(main)/chat/settings/page.tsx 5d8f07417851fc286b02d525b966d043d5630c3934454d9dde0f7ccc50a42db4
// input: apps/web/app/(main)/chat/share/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/chat/templates/page.tsx 96d6b936499c93e4ccbb1e798740a0192bcd2e1b521291c903aecf23b0833e67
// input: apps/web/app/(main)/chat/workbench/page.tsx 806a03649e52ae6b4b4d8487136387510df62de97b00fb6501add78d189d4c7f
// input: apps/web/app/(main)/checkin/page.tsx bbc28a650a1abcd926515a4d46a1b1ce3e5eb1ee15ecb0acf429626071ace8c5
// input: apps/web/app/(main)/circles/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/circles/page.tsx 5dc5b147cc4e060a352c51f9480deb7b0063dfeae971c07933cd0a4fbbfd9cdd
// input: apps/web/app/(main)/circles/post/page.tsx 77f0904efa7ac0bf12abc54aa80044b8fb46a7a41b2cf1ca3f81d1615c9ade43
// input: apps/web/app/(main)/cloud-agent/page.tsx 5270af71c5aba1125d5b3f1ec0252811aea8ba7ce2770646f1e361b409d47583
// input: apps/web/app/(main)/cloud-run/page.tsx 65a87fb774dab7630d9048026d61d565ae26c592a6205c72d94902156bdea826
// input: apps/web/app/(main)/comments/page.tsx 99fa23c318b482b94a99e0cc7fbd9ceb3de0c87c0b8c788eec1299c7da13cca6
// input: apps/web/app/(main)/commission/plan/page.tsx f0f7b16e69dc3d073f46aff3906324505c1485dcda007b4926fa797846d95dfc
// input: apps/web/app/(main)/community/page.tsx 68b92d2122e93839b949abff6af81ea08d870ce2a2f10a4ca69fe9701cde8a7d
// input: apps/web/app/(main)/company/capabilities/page.tsx e3c93f58c5d0c2c4306e0bd2e92f1d8880dc23e7f785dfe04219983732e37db3
// input: apps/web/app/(main)/company/departments/[dept]/page.tsx 626f5725fcddcc80a817e0f19650eb4d5a19f032ff4aceed4a2576bd4eaca41e
// input: apps/web/app/(main)/company/page.tsx 220b3b9b18996fa7b07c4745f3608edede4b0b9beeace1975bd5c0271b3e2924
// input: apps/web/app/(main)/compare/ihui-vs-autogen/page.tsx 1b2edb69907af975a7e3f37843479cacc491e213963282b042c99db31dbb9d54
// input: apps/web/app/(main)/compare/ihui-vs-bolt-new/page.tsx 7ec4ce0eb20069a5b7a70a348de01c6708038dde69a7df366bc1e0bc4616d832
// input: apps/web/app/(main)/compare/ihui-vs-claude-code/page.tsx a7909fab2b1dc57d5435572e9188a430f04d39ef59fe5ae747671e4c32e272b2
// input: apps/web/app/(main)/compare/ihui-vs-copilot-studio/page.tsx 5fd4882dbc5e2f254a446a1cf22610a0cdc0ff2cead0738953358e0146f81611
// input: apps/web/app/(main)/compare/ihui-vs-crewai/page.tsx 50ac297771ea5af124fdbe821bf1ab3b280799183a07d47932095f32676604c1
// input: apps/web/app/(main)/compare/ihui-vs-cursor/page.tsx 0dd380a3f83578717ca935c7d67deb916317c73c1664c3d22c294f450c3e3c98
// input: apps/web/app/(main)/compare/ihui-vs-deepseek-platform/page.tsx bc9bda6d650703e95036920f32536c1089bac761d387113cc6b8895a384c6171
// input: apps/web/app/(main)/compare/ihui-vs-devin/page.tsx 2524d22673950f4349ff02be76e0292479374a59f048463ccea5695fb1fcf2c9
// input: apps/web/app/(main)/compare/ihui-vs-dify/page.tsx f05f2c52791ef246f1ba0d305f92d28a551a53f0a311a17a44081890ebb1c7d0
// input: apps/web/app/(main)/compare/ihui-vs-doubao/page.tsx 54b08e17c30bfea783492a8428f3f1f47e4f08b1246902b7988d40f3b7a12ec1
// input: apps/web/app/(main)/compare/ihui-vs-ernie/page.tsx 5c8060b5311ac82827d49c9b12327af52f156060abf8357bc574dd9ccb19c32e
// input: apps/web/app/(main)/compare/ihui-vs-fastgpt/page.tsx a636caa0d3249aa59ef9d77d77b7bf4c21ee8c4c2109b81d2bd350ae698c1e2f
// input: apps/web/app/(main)/compare/ihui-vs-flowise/page.tsx dabc84e9223cbd90c85cf2fed24dcf8aa4f08d36b981b010d8047070015c06bc
// input: apps/web/app/(main)/compare/ihui-vs-github-copilot/page.tsx e90ac4ab5a2cfbc44b8dabc88363d995f01086338c4f0f8b793c93774e6d6ee2
// input: apps/web/app/(main)/compare/ihui-vs-kimi-platform/page.tsx 31974894919e06981dc418edb6a5a111f5fac7a45eb2f73ac9e42f65fda52a0b
// input: apps/web/app/(main)/compare/ihui-vs-langchain/page.tsx 63a725a01fd7b9cd47782b55b412cc458df5bf5f505d31eea319090b01a5f10f
// input: apps/web/app/(main)/compare/ihui-vs-llamaindex/page.tsx cc7865ef7a3bd9f9f0665c4ba9ae4f02df9af31097d17f299315a8b162a2f119
// input: apps/web/app/(main)/compare/ihui-vs-lovable/page.tsx 84ffa044a957dbdfb019bdb9032977e6ed6e850f36ff049bfd338f1e405360f9
// input: apps/web/app/(main)/compare/ihui-vs-make/page.tsx fe6a8ba410b0f92c88335fa3209f6e2b0ac8b0a4ef83780bbec88a688e8faff1
// input: apps/web/app/(main)/compare/ihui-vs-manus/page.tsx 369623d62a8b7bbcb46dafc18e9a4270e830e38c3fcaa515ae684b9808dcf97d
// input: apps/web/app/(main)/compare/ihui-vs-minimax/page.tsx 421a8f25a0c324189d7f4afe8c4cb603565a97d3688659f0d22e5081b7024494
// input: apps/web/app/(main)/compare/ihui-vs-openai-agent/page.tsx 42b403345b9206a4e0c632106e81e055f3796db4762c40231fd83c16974ea309
// input: apps/web/app/(main)/compare/ihui-vs-qwen-platform/page.tsx c4937c89a1726b6dcbd89b61c5a58395fdbf897b45104490a20e671604e5ec74
// input: apps/web/app/(main)/compare/ihui-vs-relevance-ai/page.tsx 8f27ee7f185bd2df58e78e705602724dcded86f5ed17008560b22744b9a034e8
// input: apps/web/app/(main)/compare/ihui-vs-replit-agent/page.tsx fd1b1034ab87bb9ad0b5a42c4b28ed6ab2e0e0d99244e973a1fc5705a153a365
// input: apps/web/app/(main)/compare/ihui-vs-spark/page.tsx 03f898375f3abdda9b944d46de33bcb198d6d0215549be8bee3783f65c1d65e5
// input: apps/web/app/(main)/compare/ihui-vs-stack-ai/page.tsx 311c32af2814aadf1ba6e7318f15fc329c9ea4ea1b11bab21659cce5bd09fcde
// input: apps/web/app/(main)/compare/ihui-vs-typebot/page.tsx 4b2f9bbf58c654a92b68424828d833f0bb2326e4855d4dc9520b731684084d41
// input: apps/web/app/(main)/compare/ihui-vs-v0-dev/page.tsx 8c8472b249ac0eb97a55c88c34b1375daf914212593d28736a778c9ca05fc7da
// input: apps/web/app/(main)/compare/ihui-vs-voiceflow/page.tsx fd0de9df7e2707bd9863bdc1933dd2ed628b90b2107f4b8f5cf26fe32f7f79ee
// input: apps/web/app/(main)/compare/ihui-vs-windsurf/page.tsx 426004cceefe8bc6326c109df263d170f3df6e5b781bbbc255049fad12930bd4
// input: apps/web/app/(main)/compare/ihui-vs-wordware/page.tsx 1931ff1806325b0348e8081c38699af3cf01387eef5f27477415471aec5f3917
// input: apps/web/app/(main)/compare/ihui-vs-zapier-ai/page.tsx 5df49b65a49efe26b0a866ebdde4984b08ec71a9301dca265f430f4ec74b1b84
// input: apps/web/app/(main)/compare/ihui-vs-zhipu/page.tsx 8bf7b9ce5f238e1df965389a431f2b88e8fa521bdedd3da536508e3b2a48b46a
// input: apps/web/app/(main)/compare/page.tsx 5cf0d9ba2a4ce76178ef97fcba7c2f2a2ae3513c081afbbf3f7d98bd5913e0f8
// input: apps/web/app/(main)/computer-use/page.tsx 1bb2b75245485d408e4b742df53615b3b30f9950b71967cd193cd7a1efa09470
// input: apps/web/app/(main)/connectors/page.tsx dd7e031cbc4e258dbf377077f0125d2e5f7b8a62e072d1d3f8af26b2fbe90e2d
// input: apps/web/app/(main)/contact/page.tsx b8c5bcdac84dd94918bff02f4ca05f0a71ca868ebd50398422633d1770bc6e5f
// input: apps/web/app/(main)/context-compaction/page.tsx 330015f020d2f46c70515de23b59db9dd5148152d80734566d29b37edc3bc21c
// input: apps/web/app/(main)/context/compression/page.tsx 24276a556dbeaacca7adc72c182b3767e7891d089393e6a2c19a7cd272e6f4a3
// input: apps/web/app/(main)/context/mentions/page.tsx ec63be8ae1561050909ea534543a37f12f84f9bc40d1224e356ac0dc38665b85
// input: apps/web/app/(main)/context/page.tsx 7b5139338c1fd9160bf97caffd95bba00cf8a296e1d31886cada7cc4e33aa335
// input: apps/web/app/(main)/context/visualization/page.tsx d65a75b2fe87a6f3a2b50aa5c45189f7dc0b2c5585bf188a0276baef6d0b8237
// input: apps/web/app/(main)/cost-dashboard/page.tsx 60427975d3bb3cf05ed9f2d7feda47831bd41e1b299e12eb09bad7bef6f8c812
// input: apps/web/app/(main)/dashboard/page.tsx a56ca1217412745bd3553bdc4956304e1aec79abd556f3a3fc4e48eb4253aecc
// input: apps/web/app/(main)/deep-research/page.tsx 38c56d5027289ed1aac49705d52d2eab250874019f8e59faf7e9601cd6bd9dce
// input: apps/web/app/(main)/design-system/page.tsx e2a38caae54802fe2145bc39ce0878275686ad755931024b87ba6f4dee417e97
// input: apps/web/app/(main)/design/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/developer/api-docs/page.tsx 834d7103b5c910a3ff01e3254bb860d943a0b566e95cdb7ea5f5a8aa41d399cd
// input: apps/web/app/(main)/developer/billing/page.tsx abb0170051980478bc67fd470f9f9294ddd791762889917065f7853ec2622dd1
// input: apps/web/app/(main)/developer/capabilities/page.tsx 408bb101025192ac59d591272fed30fefe5ae11f401e1abf500ae39deb432039
// input: apps/web/app/(main)/developer/conversations/page.tsx 902e457e589d3808a8b0fbc30b97d2d583a4fdda47d3165bc8bcf23b58e674b9
// input: apps/web/app/(main)/developer/enterprise/page.tsx 61320997259a7d72374ef76d9410c9cfb256ef2fe33ce88b1f767a9c8fad0b5d
// input: apps/web/app/(main)/developer/error-codes/page.tsx d9e553018d8c80277a9c78081d06fb82cb55f94dc86200919e5789bbf26131e8
// input: apps/web/app/(main)/developer/ide/page.tsx 42c29f8d9fd8d46fec00270e1d6fbc4a7b7d6343c38b32df070b640bcb9fbe1a
// input: apps/web/app/(main)/developer/keys/page.tsx 8bf0974f97e53ca84fc5573315e81d69eb29e34fa3d929409fd1c68f77a3b0c4
// input: apps/web/app/(main)/developer/limits/page.tsx 78c2827ef45cbfac3f1111e6aa4194a720e844e4ed5ed55dccdab5f94a5ce2f1
// input: apps/web/app/(main)/developer/logs/page.tsx 72f2bb545177ae476559bb76e75d1f94f2422f5928e2f18e775025a8ee0f0b1a
// input: apps/web/app/(main)/developer/notifications/page.tsx 1cbe9fb8aa6d21c0aa5c38134822feaa1e438b99041ad2e740ff0e0aed193fbd
// input: apps/web/app/(main)/developer/page.tsx 058d223c910b0e6b113e86d58a7c5892f8110e31508fd90f988248c6ed9f80a6
// input: apps/web/app/(main)/developer/pricing/page.tsx 98ff5a53b9448a91c64ec733e291aea8f124e35458fba949d11d8ac943aa1b42
// input: apps/web/app/(main)/developer/relay/benefits/page.tsx bb891682ce223ec7e2e961b9935a9e47acaf06129fc2afc8af98329553f0fe4d
// input: apps/web/app/(main)/developer/relay/keys/page.tsx 2c05dea09e4556a1d2f557f18dd7724952ef64330e3422e3f1cad25b6c223a55
// input: apps/web/app/(main)/developer/relay/page.tsx c159af6afbdd63e2c37e74e30260636e32c8b0187a94cf474b99d2b18c86bb7d
// input: apps/web/app/(main)/developer/relay/subscriptions/page.tsx f3ec7dc240a8ceaea9bd88fbea51218c84c9cfed9edb777da938e6478ac81ff8
// input: apps/web/app/(main)/developer/relay/usage/page.tsx a3feba28b60c1e5f80ea4b6e58d752bb74a47eb06046967e10caee50d38b00dd
// input: apps/web/app/(main)/developer/sandbox/page.tsx a94d324f0c7f4d9aa7320cedb389d2002dd3ce6c56d0d0025f499df3bee3399b
// input: apps/web/app/(main)/developer/settings/page.tsx c47be50200a633ef8948194a09b61f1b4da9b6cfb89f7eb0669a7c1331bca30a
// input: apps/web/app/(main)/developer/subscription/page.tsx 5f403832422da172d6204962eb2cc09326d049b496f04e5440b1b8806ed76908
// input: apps/web/app/(main)/developer/team/page.tsx c71e47f87e7854de3678345149a9da995af6b585416757516b3c495696a7535b
// input: apps/web/app/(main)/developer/versions/page.tsx 8060ac5f20345057c80ccca2a4aaf23af2ccc207f760d5b207a5a98cb442cdf4
// input: apps/web/app/(main)/developer/webhooks/page.tsx ba7ae8462b0dd831baa8bbeb9aae6f3ae0560aa60b43cb44dc454ebf8182ed5d
// input: apps/web/app/(main)/developers/page.tsx e4a6a847e564c28bb1671478df1925f636facf1e3373d3f391d398746b165fba
// input: apps/web/app/(main)/distribution/commission/page.tsx 3eba6560904166948671b580c7be6e83561ec17151c1b28ce113447c5128016b
// input: apps/web/app/(main)/distribution/company/page.tsx 0012d57636079ecc93b267fa66c56caf785757d412d1edf2035f3ed4b6a9d7dd
// input: apps/web/app/(main)/distribution/orders/page.tsx 95f806d9c1fff9c9d1c8cdb699815e0aa508d63b1396ef57945321af82ad59d3
// input: apps/web/app/(main)/distribution/page.tsx 05a38aebb1537878b6868a49d20c2c0c2bafc20e68471edbdc6dbe9db06c0e15
// input: apps/web/app/(main)/distribution/referrer/page.tsx 727c6d3cc809cfa5c34f98358dca5c949dd7b93b74b15817328a3aeed136f810
// input: apps/web/app/(main)/distribution/team/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/distribution/team/page.tsx 4bde41031a73474f1a322e2701c6f197c96423b08c80f639fe11b70924002bb3
// input: apps/web/app/(main)/distribution/token/page.tsx fa08822d0f188b93b3f1aa338148b308eab71077791d1bd1b5b187941e50e89a
// input: apps/web/app/(main)/distribution/withdraw/page.tsx e0d2a95bbe53efe49574052317d3222b4836c53cca771d3944335f88dbc036a8
// input: apps/web/app/(main)/distribution/withdraw/records/page.tsx 53146d04ce3c609de11da1184046bfd4ecc8d7bff5163087a96e46fa4c5e0200
// input: apps/web/app/(main)/docs/[slug]/page.tsx d9e39fe33ef0fb967b1a6d248330be44f86ef1f4383ea8eeff3e6596d4f58284
// input: apps/web/app/(main)/docs/agent/page.tsx b904b575b69ce87eb8a2063e05cb95b63aa5ad65e41b0a2fadfec803cc33a49b
// input: apps/web/app/(main)/docs/api/page.tsx 8bf2294cae5ecb6d12d6df47c5b6eb41d49484e4fdcbdd5ab02993c850ebbf8b
// input: apps/web/app/(main)/docs/manual/account/page.tsx 601075e1080655e6c6cce2ee0f736cd2f4dbde103c0407af2430f3e61067d79d
// input: apps/web/app/(main)/docs/manual/agent/page.tsx 065ae4e47c10d3c43227c0f4efdb60766f63d95763cdca2a2086dda4eadb3f59
// input: apps/web/app/(main)/docs/manual/ai-chat/page.tsx a993bc96c59b0016943267cc4891430958ab5b5cef5d08cb00acac9d98b34fae
// input: apps/web/app/(main)/docs/manual/billing/page.tsx 292b0da38ac86c22923eadc584dcc6d0efa3b36ea2db8c692f793ec9a50199fd
// input: apps/web/app/(main)/docs/manual/developer-access/page.tsx 01521c2726161de56bdf13d5ab77670fe6d0ef35c52bcbe7ae45a51838eb86ea
// input: apps/web/app/(main)/docs/manual/faq/page.tsx 92ec8a26b28a65eccb2507f153eb519fea1bdb48f85b4023d1dbecc84ffdea2f
// input: apps/web/app/(main)/docs/manual/getting-started/page.tsx 2da3fcc34a0722dab031ffbaf92469fee613542d6e7deb948dd96276a994d3b3
// input: apps/web/app/(main)/docs/manual/knowledge-base/page.tsx 5f3d597068003d736d7d9803cc7abd32beec2d82dffc605d259b8afded764e80
// input: apps/web/app/(main)/docs/manual/page.tsx 758856ffa9026d4c0cd3682f230c7d35a65e6586be8b940f27cbd403690d511d
// input: apps/web/app/(main)/docs/mcp/page.tsx 0bb9799c3c7b0b05dacb3c82422f5422413e6eaa76804d7ba8aee2758ccce97a
// input: apps/web/app/(main)/docs/models/page.tsx d8739cd7c01c78f7c922a5b4e83575b9d7111706f4313e1d7d692c60b3966d02
// input: apps/web/app/(main)/docs/page.tsx 27d5d7b7d47c12fad8483155f39a61c12ce5f4a906d2981a592f11c8c54ec392
// input: apps/web/app/(main)/docs/quickstart/page.tsx b1b51f8c33be4e1839626627943f6cbaa2db07fe2378ab20b3555cf6f8c89604
// input: apps/web/app/(main)/docs/rag/page.tsx 1ddbe125d9d1a7ea600d54f584f6c4b8542842921c94a9153d73ea409bc71687
// input: apps/web/app/(main)/docs/self-host/page.tsx f91d2e1fd1c734a6f8a78c9d4aefd0abac115283428734335a2ca0fcfa86ee7b
// input: apps/web/app/(main)/docs/team/page.tsx 41fe0051e20fd966fd950ec81a2b9c7a6158401f5332eeda80e5036d5896947c
// input: apps/web/app/(main)/docs/workflow/page.tsx 8b331292e0432a618c8599cd35141554804a393f73cd163c587e23da2b2df0cc
// input: apps/web/app/(main)/domains/admin/page.tsx 7b1bb44e3373c70a0af0ed6511b7a26006b7d1f1ccb48d91083de1b7143c9759
// input: apps/web/app/(main)/domains/ai/page.tsx 1a06ad7c1c2aa734cc2adf9cbe2196dcf8e52e766328ce76b55c53892e4c2cd8
// input: apps/web/app/(main)/domains/content/page.tsx efbd99c6dbfe8f278154cf6446fc3d3b4af0eb9c7b26696c9c11c6f4c4710764
// input: apps/web/app/(main)/domains/developer/page.tsx c54ac86de6f14e9de0fe87ae721bf66e8913e660b5a357d49c28e188a46b2cf8
// input: apps/web/app/(main)/domains/edu/page.tsx e4dc00e90db6bdf25e3e74da9faf47244436b02936e9499d8c63198f1e50c43f
// input: apps/web/app/(main)/domains/hr/page.tsx 618d852d8b5644646f613ad15672acf34712744216b1bf647997af39a3691def
// input: apps/web/app/(main)/domains/personal/page.tsx 329a5d2bbc5fa9b6ec73b84cb77f6c673bf0e5273e92264fbb2c8c4a1a0988fb
// input: apps/web/app/(main)/domains/trade/page.tsx 34a500c6e9adeb689a646f367955676970d6efc31d7b658ac1f6dbfb94e73239
// input: apps/web/app/(main)/download/[platform]/page.tsx 9347dce92837405fabe166aa39b08503b1494939a119d78db1608c5f0e6cf433
// input: apps/web/app/(main)/download/page.tsx 59bc8557ed62a53fa3608ec75132263f58a438dd8c09e066e49f8a07bb726c04
// input: apps/web/app/(main)/drama/page.tsx 05ac4ed7b45b98546c185b00ff55302c3914149906c1bc30692b9d75bd1b962b
// input: apps/web/app/(main)/earnings/page.tsx 33aaef695967511dd92d3b92855767557af9f02a12fc6a84eee059568e90dd56
// input: apps/web/app/(main)/ecosystem/connectors/[key]/page.tsx 649921ad90ae634ad73229afb80fd2e9f17130909500ab42f6e4478b3b8399d9
// input: apps/web/app/(main)/ecosystem/expert-packs/[slug]/page.tsx 098fab45a09bd2cf6ceecccf47cef0ed94dff9daa2efc87dc98ee3ec6ba51d7d
// input: apps/web/app/(main)/ecosystem/expert-packs/page.tsx b3874012bca5399c92bc75fb664ca004babb2448ab83f7853548e1aede67dec7
// input: apps/web/app/(main)/ecosystem/page.tsx 304843efa248b37a3b20428ca6babdca49ddb82aa8dbd38c81900ca92f28667b
// input: apps/web/app/(main)/edu-ai/aigc-tools/page.tsx 005fd84b2a88f398722245d18e7d156a3e47a9be87e7a8924e747d691b04332f
// input: apps/web/app/(main)/edu-ai/certification/page.tsx 3f543c22a94c8efe3c9f7cb9f299eacdf557f3a9200db8eb768f0fc7cd564cb1
// input: apps/web/app/(main)/edu-ai/courses/page.tsx df985b33553e2b5d0aa15320823d23ccb647e1813dd455f3afa413903b366039
// input: apps/web/app/(main)/edu-ai/map/page.tsx 8d2a321c066c3cc021fa48f52e96fdf6eb7cd2d3d392955a6494a70e8d326425
// input: apps/web/app/(main)/edu-ai/marking/page.tsx 329d1fba5366a69f9d526e6549e600ecfd619766caa8189ef7b3b330a0c29f47
// input: apps/web/app/(main)/edu-ai/outbound/page.tsx f210fb3ce2ee2d226e13145605f35862bad608a93fb58ffe95bab84617a035e0
// input: apps/web/app/(main)/edu-ai/page.tsx b9b0cda9b604916f23f82f1b13c0f5e8d93ba97624e5b111f7b0cf524aa47a2f
// input: apps/web/app/(main)/edu-ai/policy/page.tsx f77f2eee127491df855f1a9bf3a524ee68ca1a6ae945e0e6ae33810b2cdbc21e
// input: apps/web/app/(main)/edu-ai/tbox/page.tsx b444817dca9c8e95459e6d777b39a23da21c2f05b0e96aedebc6160e98ec68d7
// input: apps/web/app/(main)/edu-ai/video-compose/page.tsx 98c15ceb2d9870f49aaf6f0b859b0b9ff74e9d8716383e2b6489274f9b1e9fb7
// input: apps/web/app/(main)/edu-ai/voice/page.tsx 6951d238efba8d4d478d8ce50d6530ac2fa1894415d30e1acc107e50ec9d2b89
// input: apps/web/app/(main)/edu-points/page.tsx 587e91f93ced2010ba9ad5d0c7ba58a8a565d966542c7d51aa0c9403ca37dc1e
// input: apps/web/app/(main)/edu/attendance/page.tsx 641d6e7944597cf19f12e1971656f477fff45be919c42edc21cc48ad553f9d6e
// input: apps/web/app/(main)/edu/certificates/[id]/page.tsx 30c76c078af2e8d4b7be7c0b2bc032d8e6bef02caa9c6852d6bdd187dc173fcb
// input: apps/web/app/(main)/edu/certificates/page.tsx 53dae18588908c650922f113a1159344e3129b6d9993ef248c469d95a52c950a
// input: apps/web/app/(main)/edu/courses/[id]/learn/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/edu/courses/[id]/page.tsx 3e8b1025fc51b722335ad922830d0eb9363a75759bf9b11aafbf7cb5db4704be
// input: apps/web/app/(main)/edu/courses/page.tsx 85a8f858c53077a481e8a11de4c70ed968b6e717af84f4558d122cd2bb86ec9c
// input: apps/web/app/(main)/edu/dashboard/page.tsx 7a41150e1ebb5e78f92966334b2d753a5b3cdcafa0fdb83c6780a281c86a110c
// input: apps/web/app/(main)/edu/edu-management/attendance/page.tsx ee249673237ea43b362e64ac999eea54c1e170455eb5433939a3fc06835a38ad
// input: apps/web/app/(main)/edu/edu-management/enrollment/page.tsx 4f0903664cc3da2a10ad9c68d1d1b4a47cb6b5bb5067287d2847b267a7a71209
// input: apps/web/app/(main)/edu/edu-management/finance/page.tsx 7fd83df1bcd0d04b34ea39bf03340326058fa61edc4f086fa2c46e9d33f54cc9
// input: apps/web/app/(main)/edu/edu-management/grades/page.tsx 995cbff800387b67319592f4b6ef107859ff49a08f1e944bf8092c45c8d557c7
// input: apps/web/app/(main)/edu/edu-management/grades/trend/[studentId]/page.tsx bc6a04718ae14638d59ed11026b720cb0706d9b6b1009a08362b9486c21ff94a
// input: apps/web/app/(main)/edu/edu-management/history/page.tsx 85a747cbb1fbb3a6c2e0b5ecbcca7e7fc926c701c97375e357c51c9291dd91fd
// input: apps/web/app/(main)/edu/edu-management/homework/page.tsx 8a544efa39c6f7c569f8ebba0a92c54a670ad7c29bb295ef6c88698a9a29dfba
// input: apps/web/app/(main)/edu/edu-management/meal/page.tsx f8389c42ffed110b78f2830be976a27c2ebb03880c65e1659acbaba575f2bab8
// input: apps/web/app/(main)/edu/edu-management/procurement/page.tsx d7eab79a159fb4f2beb7e4279e2777102edbc9c393222efefa52ac77c802c7ef
// input: apps/web/app/(main)/edu/edu-management/schedule/page.tsx 0995df9c3caa2987b44d07208edd3db38078f37a7a6984714d613a57d6fe0e7f
// input: apps/web/app/(main)/edu/edu-management/scheduling/page.tsx 5ee1d0f6e76fb0e6bd806814d02a02d914c30a18f754e2def172d3c39a856864
// input: apps/web/app/(main)/edu/edu-management/study-plan/page.tsx a694a3bcf917afe21dab9bf015fcc45374464695a31d9812080d144a00503899
// input: apps/web/app/(main)/edu/exam/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/edu/exam/[id]/result/page.tsx fd23d193dee43ff51841125e799a6c64265e22b0499200947c6404d12b2e2954
// input: apps/web/app/(main)/edu/exam/page.tsx 75bf5e4d4bcb0d8d18dfc49da391e73d3357d798eff8f783b5c6cb485605b6fd
// input: apps/web/app/(main)/edu/notes/page.tsx ffe277d7267e8230da767554ef6abebd4fd786fc811dd5c15cd52299b434d467
// input: apps/web/app/(main)/edu/page.tsx 5676e95679d2502f6cd77fd60b3b482af8b4cd19de696436b62fb18f3c71c222
// input: apps/web/app/(main)/edu/parent/bind/page.tsx 559fe0de53b0015091b0a469f28c8904c1444590522ecbddf4ef03ee0d25125b
// input: apps/web/app/(main)/edu/parent/children/[childId]/attendance/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/courses/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/grades/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/meals/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/children/[childId]/study-plans/page.tsx 1dfff0a7ded915c98ab6af725586589c87f271ce319059cf48989e7179097589
// input: apps/web/app/(main)/edu/parent/page.tsx d9b43b641d596bf870142c05207db129d4d7c2e49d0d5b149a6d4ce04596fd47
// input: apps/web/app/(main)/edu/progress/page.tsx 7d0d3cec708eb56ab7eb09a38c3cc97891c736e2fb365f7838a2e10821cd2c2e
// input: apps/web/app/(main)/edu/qa/page.tsx 9088cf2778111c5de791088cd9f01bcbda2dd0f71a6f047fbd8c681e3a130b66
// input: apps/web/app/(main)/edu/schedule/page.tsx 0858c8e30c98282422685365c77208180d1c26d8cc62eb55077085fbae1415d5
// input: apps/web/app/(main)/edu/shop/page.tsx 614adbd4ebb8c08ca3e986c679bb9fbe315bbba81ce181e5680e2c73823ef7ca
// input: apps/web/app/(main)/en/use-cases/ai-design/page.tsx 867269a1e6f42c19e4f1c6d317d4a0cb4353c1ae34b75f56c716bffdba505749
// input: apps/web/app/(main)/en/use-cases/ai-edu/page.tsx 23cd556150be316acc8b56e3e91b1ed7c6a8b4abea0daf93f5999235838794b0
// input: apps/web/app/(main)/en/use-cases/ai-marketing/page.tsx 0cbca87a4ad4f755077970ebd206fb0e1a116c4fe91a07473f8c794823e422a5
// input: apps/web/app/(main)/en/use-cases/ai-research/page.tsx d1df448c29570aa93e8dd58016a982a5b8d75b07304f1d1b77bcc33b0d4fd612
// input: apps/web/app/(main)/en/use-cases/ai-translation/page.tsx 005637be4726fc10a33817289ec3b2be77a723ec8557a03d338aa431791463e2
// input: apps/web/app/(main)/enterprise/inquiry/page.tsx aa20b6854cdfc1f1f0f2614c4b5e3e21eaba22a79345ba034c58b3f110901353
// input: apps/web/app/(main)/enterprise/page.tsx e92a22969539402162bd1794714526c8d2c5e84cad577a2d26bc1ab7a35a86f9
// input: apps/web/app/(main)/exam/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/exam/[id]/result/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/exam/page.tsx 8e3f0b10fd7e7763ff0f33282ae140cd93d9024b53a27126cf053e7062cbb0f5
// input: apps/web/app/(main)/exam/wrong-questions/page.tsx dfbbece2c628b01ea5ef35b09851603cdff41f28a9e65357258baaf1c3c9fa74
// input: apps/web/app/(main)/faq/page.tsx 321f11d6ec9fd30626f28acdb351a9a1f65f48aee20fd79709585ada7938953f
// input: apps/web/app/(main)/favorites/page.tsx d481c1d7786d58f165f00e893b6b261f39237663c786c6bf050c7384424ac468
// input: apps/web/app/(main)/feature-center/agents/page.tsx 8061ad27c1795c013da7d168b483178fead4209b2af66bc138956f84bba1c11e
// input: apps/web/app/(main)/feature-center/apis/page.tsx 9368bba9ee1c022511a6be9d9fb11cb3200060aacc30a8558deed530895fec19
// input: apps/web/app/(main)/feature-center/documents/page.tsx aedc4a2b4916de562090acd8cee65790f87bd0b20a465885d30205244a27a0e0
// input: apps/web/app/(main)/feature-center/models/page.tsx 14d57835b609844558e1a9e29d07e134b0e34c49cc73734424998dd1ce5350e1
// input: apps/web/app/(main)/feature-center/page.tsx 29b54cbd870aedc7dcb79b08c88972d46b1e32a1ce4e8713596749c7cd1ebc5d
// input: apps/web/app/(main)/feature-center/sdks/page.tsx f69a1995239d6ce1d043574bf60b4ceadf9ee5c2fdaed6645c15df4427919f1e
// input: apps/web/app/(main)/feedback/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/feedback/page.tsx fcda71ffe3c5f0e044a3a9cad07d22d093daecc89c93d34a7dc294b21f0ba6f8
// input: apps/web/app/(main)/figma-import/page.tsx 6a43aa19badfef22f241630936f23ad53661e8b59d5e7e13f5f0a6d70c56e2fd
// input: apps/web/app/(main)/finance-ai/page.tsx b7d06fba68567de0f9bd5c3e845404b4918c84b65178142bbb7b6bc0e370d74f
// input: apps/web/app/(main)/following/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/forge/page.tsx d712c69870f5c6ec54fec78189e7518e1b43c20cc29a4f3ff518a53ba050d985
// input: apps/web/app/(main)/free-ai/page.tsx 14251afe2b1cbca09b1bd672b0d3d4283992db241dbd30d8075e0418c6bc0edd
// input: apps/web/app/(main)/fund-data/page.tsx 4c090aa7dba1d0b6a6c6985dad7d4cf29abed259da8790c57fe21bdd02596b74
// input: apps/web/app/(main)/groups/page.tsx e45c9487f368eb29b2cd6a078eb5df43c6d831a0b267a5df950f0c387d9f777f
// input: apps/web/app/(main)/help/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/help/page.tsx f1b986b45577a258470ee0055e73c097a79a950a13d73614393023822d77a069
// input: apps/web/app/(main)/home/page.tsx c363a3b298783696813c1ff6c01ea43d10ac6a57a18ffeb7a2aabf1356e1c93a
// input: apps/web/app/(main)/hooks/page.tsx cb068846ccf5249bc3550b76cbbed06c8005f387f25649cb4ddf2e01a852ad3d
// input: apps/web/app/(main)/hr/my-attendance/page.tsx 23cfb730c1bcd707b893813f88b772ff8a3ca447afa71fbbce056ddb992a07d6
// input: apps/web/app/(main)/hr/my-expense/page.tsx 0b64e11d1d14ed80905a389439143d8b09e36670f8059767530659273f190327
// input: apps/web/app/(main)/hr/my-leave/page.tsx b9b5a0b7056b6722c7d69df15c11754220e985c25904816b83bac1e9d9948ee8
// input: apps/web/app/(main)/hr/my-payroll/page.tsx 5f975ab928ac5c0470dcd83f2b68bd85a0d7b04a704b71a5f2836f501ccb41ea
// input: apps/web/app/(main)/hr/my-perf/page.tsx ca4be0a842cbcf58647be60697025d95f0d72f89b45594190c3abc520c2be869
// input: apps/web/app/(main)/hr/my-training/page.tsx cb5ac1cb0ea3cd78e6b3bc16a0620e0f088ec9c6ce4b4c8a8c8b05a5031c5dca
// input: apps/web/app/(main)/image-gen/favorites/page.tsx f4fc63a8d8e6ada0bf0320a8b9a6d94b7bc92a70a9f3d8f66093e629099024f5
// input: apps/web/app/(main)/image-gen/gallery/page.tsx b888f7280b326d148250d5891bf6b2ef2d42f63faeb0df9f5fcb15a63e8cc73c
// input: apps/web/app/(main)/image-gen/history/page.tsx 430d4e8e398eb0f9bde7c8974001e2c18875e8118bbb784003039318a242dde3
// input: apps/web/app/(main)/image-gen/page.tsx 81320b264a3d60561d2b45cf945c983733e68a11428960642f07639f61a6cb3a
// input: apps/web/app/(main)/image-gen/templates/page.tsx 2996f934780af80e6dd66b7540204ed0fdb413f8fc74a724e0d78bd6e4af8b38
// input: apps/web/app/(main)/invitations/page.tsx 9d17050e9d17b5b434f374b3883234c1bf3be3f046d3afd749638ce89d151343
// input: apps/web/app/(main)/invoices/page.tsx 308d4d880f67fd68329aacc33fdfad1a34d6c37fc67b75b69dd9669ccf1a54be
// input: apps/web/app/(main)/ja/use-cases/ai-design/page.tsx d53806da23ec3a8253f0bb32de91853d56d76608de378df079cd1393c588d07a
// input: apps/web/app/(main)/ja/use-cases/ai-edu/page.tsx cf10e59291f424360151a6071f865e19d7638472c92bc2ea6e0d6a87dd2b6bc1
// input: apps/web/app/(main)/ja/use-cases/ai-marketing/page.tsx bac772e67ebd7b06627a831159e6066502d333a0a68df243e49c1943f97fd0e9
// input: apps/web/app/(main)/ja/use-cases/ai-research/page.tsx 49cdf3c83b8544645fed7b96fc321dc4268b4fed646d293fce293957d140372b
// input: apps/web/app/(main)/ja/use-cases/ai-translation/page.tsx 1d10f18cb90e01023fe000a8058374ada4f52efae5f6388e895dacfa5a6d494d
// input: apps/web/app/(main)/knowledge-base/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-base/edit/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-base/edit/page.tsx 06bf7c2e75a9364766505300c734a149a0ea22dc250abc6527071ff9998b2ce7
// input: apps/web/app/(main)/knowledge-base/page.tsx f6806ee60537bd39671f905b3171c899e396efbfda870dad928109339179efb1
// input: apps/web/app/(main)/knowledge-base/search/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/knowledge-cards/page.tsx 52b5c8fabe8bf14e309268d97141c78fd9c6c587ffdfc0f23fc8ab79bf2ad110
// input: apps/web/app/(main)/knowledge-graph/page.tsx 6ac1a1802f5ab9aa7bbb21e360827e2619ffbd94057b43e9bd8a61d96bb197c7
// input: apps/web/app/(main)/knowledge-planet/page.tsx df1f6d679da4e2ac65b411774a327fc40dc9b38378e8e2fbd558f9dd5990c65d
// input: apps/web/app/(main)/knowledge-rag/[id]/chunks/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-rag/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/knowledge-rag/manage/page.tsx d3fadd825e50a91de87aedb0de0c0e65dee264f02a94d9a49de2925c87bcf28b
// input: apps/web/app/(main)/knowledge-rag/page.tsx 6dfc4d7cc321632603972c3204042ba467caa290660e748886d9ef5166c8843c
// input: apps/web/app/(main)/knowledge/page.tsx 7c986c6f94b6a32abb852ef3ddc471dc5e28d9105b8b197cd42011da4f78ecc3
// input: apps/web/app/(main)/ko/use-cases/ai-design/page.tsx 532e6a4d5a3b865f91aa7071075e4abf24dd495f99752622f7078f5798db320c
// input: apps/web/app/(main)/ko/use-cases/ai-edu/page.tsx d5679f6abec0c42b3ee88146f471d9e44ff38a9a2a8b2ac70d07e21b73ae767e
// input: apps/web/app/(main)/ko/use-cases/ai-marketing/page.tsx c56d0c271e92864824707f3983b47158496e984ea6f74d38799c6f69a803f895
// input: apps/web/app/(main)/ko/use-cases/ai-research/page.tsx 09f368f22d81867c9db870234a47d3f6d0d876186d23b6722026b27032ab342b
// input: apps/web/app/(main)/ko/use-cases/ai-translation/page.tsx 3e4a171795ffa89d97e6e4a26aca8c5b38c7360835e41c956be010b6bb9bd596
// input: apps/web/app/(main)/learn/[id]/homework/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/[id]/rate/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/buyconfirm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/learn/map/page.tsx f288009391e0719c52fcb6adb90f8f4db3ebe918c69bb1669e29cb18ecf4cfd7
// input: apps/web/app/(main)/learn/page.tsx f5c1012e2f8c04064dcc3537a667433c7d2125a266e2bc08bb570141ebe55564
// input: apps/web/app/(main)/learn/payment/confirm/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/learn/review/page.tsx 88fd55946b14cac62352f24975058dd14c97020cc1fa1dfc6567d77106057b81
// input: apps/web/app/(main)/learn/topic/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/learn/topic/page.tsx 378d5064bfa7df1bbbc61526b2f74ed28f1819aeff3b6165847bdb43b5a99815
// input: apps/web/app/(main)/lecturers/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/lecturers/page.tsx bb486eb13eb64c7e0fe47b0edb5e126b791234ef5d2528a812936d27f1f0b50f
// input: apps/web/app/(main)/legal/service-specific-terms/page.tsx 32c70ee8c0eb93916118c1cb67050a766c32f0ae86b703afb2ebaf2a5c51e187
// input: apps/web/app/(main)/legal/supported-regions/page.tsx 69e4af9dda1fb56fa42e007caac458a15fd3d5390560f332b12377cb4769303d
// input: apps/web/app/(main)/legal/terms/page.tsx b4536b1cdb949410cdbb8601c615bb979693f50b7c6eb60b275001dadc35cc3a
// input: apps/web/app/(main)/legal/usage-policy/page.tsx 5ee054547344e87d802681d3e6703ae483712e0bc179e734d7383e66aa13f6b4
// input: apps/web/app/(main)/letters/page.tsx 8209918966779add657a96640312b3cd2e049978442a1a9c5759fd6676890854
// input: apps/web/app/(main)/live/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/live/[id]/play/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/live/host/page.tsx 7c8870b75aac09c7f9f3682fe4fcca02004fcf47e3c118aff6f62e5b42c3546c
// input: apps/web/app/(main)/live/page.tsx f11f60e5dfbf5fd36d45e41793d58ba85568301178dd18c030bda9595be6552f
// input: apps/web/app/(main)/master/agents/page.tsx 0288984ce02246972cb1cc4b36c2b5c825c29a12b63111086194914dafff33a4
// input: apps/web/app/(main)/master/approvals/page.tsx 56979727558ae91f43e5b133ad45481b80168046eb5b0010e0747fa97e79717d
// input: apps/web/app/(main)/master/page.tsx b1628b9246b6c9e992ba849522f84d2c587bdd8be3bd5d2d07f6045060fc7ab8
// input: apps/web/app/(main)/master/tasks/page.tsx bd0a00696b7b7d12979ae4f4c0fac43bb7990eaabb2fb8238d9724b3c6d5e754
// input: apps/web/app/(main)/mcp-projects/page.tsx 8083d86a1ffdc43d0480d154482c92eeb73b0ea5ca834c4ff5d3811cc1194eca
// input: apps/web/app/(main)/mcp-store/page.tsx 3801930b21799b9b5fdfda53588178b765ed08d5dcf53aedd69fa6f0591fae38
// input: apps/web/app/(main)/media-tasks/page.tsx 7af14619922bfd40b59b4b20416d013d322db455e481a73fb746dd20083a7840
// input: apps/web/app/(main)/member/addresses/page.tsx 70fa33fcb4617076fa33ea326369a9175e7382c26e6e9e39f15a4fa68e32245f
// input: apps/web/app/(main)/member/benefits/page.tsx 6c939da2acb382bd49411d3f218117e6b54e68d2e9dd75c1152b1e8118ee20bf
// input: apps/web/app/(main)/member/coupons/page.tsx c78d139ec5cc1c10374fb2fe25e2d3a7f9ad4b94af6ee9168ca339524ae047d0
// input: apps/web/app/(main)/member/dashboard/page.tsx 23c90c18230bc6d287e7af274004adaa0612dd3c33633aba298cb71e305ef496
// input: apps/web/app/(main)/member/exam/record/page.tsx c7b9c4c1429547d45c60ab1727f59085f00dfff5abbcf913622c2a7a09ad3d08
// input: apps/web/app/(main)/member/exam/sign-up/page.tsx a7a9ac07e3dc799b6369ea3be295af0e9a4c95308fa4b349086a846f71c2d4b1
// input: apps/web/app/(main)/member/favorites/page.tsx 7b6f01703c80615a15188f76e5ff9c1ac00bd13e30f25414d645cd83f1d71791
// input: apps/web/app/(main)/member/feedback/page.tsx bb4c93f203ad36e60bbf90dca0ba63a557e4f8d25a73f6e6125d843655638af4
// input: apps/web/app/(main)/member/help/page.tsx 00bb78b4362b80e73e48e01e58f5d465cba4fbd80fe7a816eceb67a6f4741f3e
// input: apps/web/app/(main)/member/history/page.tsx ab2065350d5aaad0a661d4d8b26992b1d405b562125aa9d6d057b6953b84dcd3
// input: apps/web/app/(main)/member/page.tsx 2ec34f6d459cd8edd9922fe77f8e3564dc33c57e44abc0508bdc5a724afa498e
// input: apps/web/app/(main)/member/settings/page.tsx 76f301751744d6611d2bb68178589fa33e88ce325c7cc8c39c62821bbc339562
// input: apps/web/app/(main)/member/subscription/page.tsx d500f1812b2dab7cca4b8669b7eb194198091639e341100e706482457986291b
// input: apps/web/app/(main)/members/page.tsx dd7ecafa52a4019314119737672cb22433af4d39ef93ffb8df5501f01d541e4c
// input: apps/web/app/(main)/memory-manager/page.tsx 6be8d253b99e384b8be559d28d8828ed22f7af5ac7d7e735b39dcf4d475f2e2a
// input: apps/web/app/(main)/memory/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/memory/new/page.tsx 890f7e4951858962b7dc5a216d0f20d83a2ba1e887db6b4fd460675a40b02c77
// input: apps/web/app/(main)/memory/page.tsx a43ddc291fa31cbbdfa7d4ae884f10710552593c0b149a01af726d50c9d6e974
// input: apps/web/app/(main)/memory/scope/[scope]/page.tsx d3cf5def475b03c0fd96f57fa00a6557e248e9439786c0875dad1c82b69d41fa
// input: apps/web/app/(main)/messages/[type]/page.tsx 749b9152f64d21ebf7c802ace8b671b09134fe44726fc2185d6e5825369c25e2
// input: apps/web/app/(main)/messages/page.tsx 99330cdb8f783573854dc167c8b6e8f9c2b730cebc14844b3c49e988f9998f1b
// input: apps/web/app/(main)/mobile-dashboard/page.tsx f842ccb24512e07fcec014c94c08af18d0eeb34b699579956b0202688479c55d
// input: apps/web/app/(main)/models-pricing/page.tsx d52e3cbdfd30d7d66fcdd54ea0e4b6a277874fff8c29467374fe50011468b3ea
// input: apps/web/app/(main)/models/api-docs/page.tsx 35f273906db7f2ba614c888e69842d92cf4d1059b0b5956383e1a81dbcf8dc76
// input: apps/web/app/(main)/models/billing/page.tsx 57ef28427c02825a5f4622e3a259c3cd1e7708c0f770c44797303d1fc94912f7
// input: apps/web/app/(main)/models/channels/page.tsx 594ff458d743e9332b9b904df359a6edae2ca93c0b9b46f57432bc11d1e2272f
// input: apps/web/app/(main)/models/chats/page.tsx 79197a92b7eaf0e6204a4bdd6f8c9f8fb9d8e203d7eba85993f20eb1c4cb62cc
// input: apps/web/app/(main)/models/contact/page.tsx 29fb24753eee70763af905a973edee28ebdd452f1dcadf892d385a476edd8cf3
// input: apps/web/app/(main)/models/eval/page.tsx 1719498e9a4f6a4fcce858b6b0a907317ba5db743c414d049c69bdc120dbae02
// input: apps/web/app/(main)/models/groups/page.tsx c8d0241b0cc4da20fef8ef24e167804bb3579145d0bcf0ed33d978d5c3fdfbe3
// input: apps/web/app/(main)/models/keys/page.tsx 36e61babaa1ec2666d828d34bd6d779fa5f082baa8f480e3f87817216b33d526
// input: apps/web/app/(main)/models/logs/page.tsx 008dc8074fabc01d4abd7284f28d1f35907b9f06eb11caa0d1d3137dc378eca7
// input: apps/web/app/(main)/models/openclaw/page.tsx 1b0f048363e7b191fd54f85dcda630bd08aeb89aa7f6f220956b32e4f82d96d5
// input: apps/web/app/(main)/models/overview/page.tsx 85629f6e5ca1e3c528e05b5c2f8aaff5809b346f0c44abb39eca01a36a14baca
// input: apps/web/app/(main)/models/page.tsx 5a4e9722c8358f30a37324c373fadcdc5121019f3eca7f2aa587006928f3c1f6
// input: apps/web/app/(main)/models/prompts/page.tsx 4d35be353aea9a81bdd3d143eee175fd7c40fe17c8592562d40b5781f3afaab3
// input: apps/web/app/(main)/models/redeem/page.tsx 3ed5f08935dd65128c3b81b46b317ecc754858b19c55c1d2ada56e09aed64597
// input: apps/web/app/(main)/models/referral/page.tsx 7b672dd4dcde1216a88b8f847ff670fc6637660f0fe95e8f4b5d67be070b5619
// input: apps/web/app/(main)/models/skills/page.tsx 08681c18e7f8af796388760075f3993832dbb3ebc90508b392f35fa9378a449d
// input: apps/web/app/(main)/models/trajectory/page.tsx c3ecf2a29f25bc985b274a57a85c78988686f1bb18ef6cc0edb94af237a7769d
// input: apps/web/app/(main)/models/usage/page.tsx 6d1039671b884be73c724200e2836fc237612a19ff9f7f217c6e244256b2e0b0
// input: apps/web/app/(main)/models/users/page.tsx 58bb9d3b5feb2e6f0514404a809288ba965301027e483def92260c8bbee47cf9
// input: apps/web/app/(main)/news/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/news/category/[id]/page.tsx 9a4a74a52e0389d02f9c16d560907b2ba26abd2591906028fe504fbad9b58ccd
// input: apps/web/app/(main)/news/page.tsx 9dbb7eeb354b0b2c4224fd9e59ed3348b7e6e6a231a39cb278400fdaea3f2720
// input: apps/web/app/(main)/newsletter/page.tsx cdba2b84b0d8d5fb0819ab75d90ff7f6483e66c9e333899f77dea5a129224d67
// input: apps/web/app/(main)/notifications/page.tsx 1d01f9c5fb6d962a541110bb976d2e31c61514df270741f8018ee7b46ddaec64
// input: apps/web/app/(main)/oauth/authorize/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/oauth/my-authorized/page.tsx f9ec88268fd2134e6c734fd9879925ae365b8246748ca94fe479f46fb40ab3ea
// input: apps/web/app/(main)/oauth/platform/page.tsx 0f6a310c2aa7d5736921c18e7b23bd26009467b6a87bd4ab4ca46d89122380c2
// input: apps/web/app/(main)/onboarding/page.tsx 2e680b428ae2ae653201f80b54bbfcc7ad35e04149a208abb6121bbbf9296672
// input: apps/web/app/(main)/openclaw/page.tsx 373e8c162295b66f930b9481ea86a08a8283b56a0e4c41ec7187b87118347b67
// input: apps/web/app/(main)/orchestration/page.tsx 080eeca393fbec2fb260364f9aa8ff441d514b0dd70768766d7517ecdfd6e3f0
// input: apps/web/app/(main)/orders/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/orders/page.tsx 6efbecf0dcd173d580488e30c226464d45082d19eca23faec81fb68f500d37d5
// input: apps/web/app/(main)/p/[artifactId]/page.tsx 021b94ee2d5632e61ce741feca948adad2f18ddad92122486943e1200b128471
// input: apps/web/app/(main)/patrol/page.tsx d69b567b476df9b816539c58007dbde7b0900d528b441fb6bfc77bd8fc3acb05
// input: apps/web/app/(main)/payment/checkout/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/payment/page.tsx 22988098bbaee4000cab71f17ce22f209005cc32751fdcf459e16d1eb2e9b4d0
// input: apps/web/app/(main)/personas/page.tsx e7adbe6aeae549df2377949e8947453a136f0748a2bc2474b7179f03cec7b168
// input: apps/web/app/(main)/plan/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/plan/new/page.tsx 7600e537e3bd9911c2338b7a3b57a4d77485f5e00576f296cc7e49dd47dd964e
// input: apps/web/app/(main)/plan/page.tsx 62fe142e63f5f441718c122dfaf9941c5b6bd1cab401776d97eb8947df06a874
// input: apps/web/app/(main)/play-beta/page.tsx 782878ccc647def051105b9ac08b7fc6a2c19607d43115ab7b792c0df2c9fddf
// input: apps/web/app/(main)/playground/page.tsx 59ec3e50955b72879bffbebb89b5d64a8ba56c4758cd4647d1d285ab27617666
// input: apps/web/app/(main)/plaza/[id]/page.tsx c915778c9d6147d55911c436bb54269f1ca42cb4d2c9503b6795c7f36d72f283
// input: apps/web/app/(main)/plaza/new/page.tsx a2e5e81722d99ebc2549c39c8482e17bf31dbf527462ffcf21a37165b12fefa8
// input: apps/web/app/(main)/plaza/page.tsx 7646688c9b22bbc29283a41c136cd55162c7bc1c82e0809ac8bafe1a75451148
// input: apps/web/app/(main)/plugins/page.tsx 62429d7f3d6cae03f756884e44ba5ddc2bdfffcd67f719e742f916f3100807b8
// input: apps/web/app/(main)/points/mall/page.tsx 592ce9daa327fe1cdfa5ec7d8926ecec2ff4ede9318e81691cc701225fde9d00
// input: apps/web/app/(main)/points/page.tsx 8e4e6acba60bbba6c84e5f31a00b8fa29c284f7517db13dcc8a7656c3c6af3c0
// input: apps/web/app/(main)/points/sign-in/page.tsx 45c1a87d4b2a0e96a756dcc508db7d1bd05150c7bcd58ca8f626337598ee48d0
// input: apps/web/app/(main)/points/tasks/page.tsx fd6608f7625a6f02004fc503075ac38716c50c45ceb2d5a08c0f9d41ca9eeee5
// input: apps/web/app/(main)/pricing/page.tsx 0a1c3717f2391db2cc15487136f202ec89b2a8366aceed099f40d0567d45f3d1
// input: apps/web/app/(main)/products/page.tsx bca2f8e745373d271291e554192cd1728570e61ba957c65a3ea48893a687b6e3
// input: apps/web/app/(main)/publish/account-pool/page.tsx 14ffaa158ea5f1fb1ce548ef543e8ca6cb4937a9a977a3d9edc5ee350297c0af
// input: apps/web/app/(main)/publish/accounts/page.tsx 5254bd2d9788ebd9358cf7224f21d67c14f099aa1b9150809da36975e9e7d633
// input: apps/web/app/(main)/publish/ai-draft/page.tsx 9734c8efba4b8c74d7e3f0ceb13a97dcacdec6bd65d4b3d636dcea8000594645
// input: apps/web/app/(main)/publish/analytics/page.tsx 2438a4f53717b9ebb606e7146f62772d2a5370abeb91cb125b01a83a0fcf6056
// input: apps/web/app/(main)/publish/calendar/page.tsx e86fd335003a1bffaa93f9b7e34d12cb0ef659229e67ce5d696759802e10ed48
// input: apps/web/app/(main)/publish/history/page.tsx dde0536ebcbe0f2cf96261e8ab53d8acb7774e5f84f97af739251d16eeda0604
// input: apps/web/app/(main)/publish/monitor/page.tsx 9ac8e332683d8057372d50132f5d8f558beb9860cfef7ab2c5d454f91937f08a
// input: apps/web/app/(main)/publish/new/page.tsx 3e9189e1f62e5dd3d3364250ed9394bcf5e93c2d9ffd081e5b8687c6a30845fe
// input: apps/web/app/(main)/publish/page.tsx c8db96a527dec17f81d00d0195ba83a0170b7ef84bc975fb318ec5f98ff384cc
// input: apps/web/app/(main)/publish/workspace/page.tsx 71df2acb71a8b39041a15c4aca573f03a6b3dd6afc3d6321838f90dc6bf8f10f
// input: apps/web/app/(main)/purchase/page.tsx 9b9037ab03cbfdad16c70fbc52f51f7030a69d6b495c8eeb7b35eb5fe0765d5d
// input: apps/web/app/(main)/qoder-reset/page.tsx f09de8c08ab8d1448a9c171aec43138b116ad67b0c572509f0559738ff617ad9
// input: apps/web/app/(main)/ranking/page.tsx 910974576ec729b0a2ff5e3f79882953043c8799317f4c00fb6d114dbd9bb1f2
// input: apps/web/app/(main)/rea-capabilities/page.tsx e34580cab1f3e5fb4cf832d14ae85be6fe0f409c555114077991c1f6f37d4e3e
// input: apps/web/app/(main)/recruitment/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/recruitment/page.tsx df35c118dbc4993e438fbffd71a71228ba9bbbb6fa3451dadea15b65f937218f
// input: apps/web/app/(main)/refund/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/refund/page.tsx 15d77dc25c30d09cc358bc70c25b92de2f90ba676c8b08923addd1fb4ed32845
// input: apps/web/app/(main)/registry/page.tsx f9a17bd57319d8ec5d640ec139f0b9b38fefc1c56a68ad040b74edd4d6a9e421
// input: apps/web/app/(main)/remote-terminal/page.tsx ee8094697ac3ce3cad15d3eb5341396b30ad5ac71bd7b1018d016894307666c3
// input: apps/web/app/(main)/remote/page.tsx 0c111c430e29782544b6185ad8d74fc468188a6b5bd1e329199c85bb637715d7
// input: apps/web/app/(main)/repo-wiki/page.tsx 16902c89489dad0753d65aa1c37c8ddb9e2b43ae37318873acfc12cba89c9afc
// input: apps/web/app/(main)/resources/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/resources/affiliates/page.tsx 6ee0101f481fe2082729a14b5773d16413f70a44ea2d11bc3f784f6de5a728bd
// input: apps/web/app/(main)/resources/edit/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/resources/page.tsx dc406cbddd0bff0179ea83e73510ca764555b0f863e34f98ce7e768ad81d9e3e
// input: apps/web/app/(main)/rules/page.tsx fded796d761de0925cc5ca6bc9fd7bf01bd616c0e497cd528e1aa5a532b69e68
// input: apps/web/app/(main)/s/[code]/[[...pagePath]]/page.tsx f2faa58dee17e642711bc6a249c8d6e7e8f6b5bd497ed8798a2b6cf71e39c0e7
// input: apps/web/app/(main)/sag2/page.tsx c0cbceb953439ebe9b84888ff9db1c62ee21c407daadc4e72bc57511ec47eff8
// input: apps/web/app/(main)/schedule/page.tsx 0d122014b13f5e70eaa1fd4b45a1d24035455a13e83876d48c6fc455695d0ab9
// input: apps/web/app/(main)/search/history/page.tsx d3f2486fbd5f6a743dd03a4c5f2a784273c0f89d27a5f0206581d4f9f9158104
// input: apps/web/app/(main)/search/page.tsx 8129cb87bcc00cb131d0977346921a0c06cc333f79e9ab83717a71441c0f931f
// input: apps/web/app/(main)/security-audit/page.tsx acf263013c8b2af76a0c4530999e29f1794c02e4a8613d0b35bf5a5bc7d06ef0
// input: apps/web/app/(main)/self-healing/page.tsx d6de4f186055ed8981156be7e549b37b1e9b3b69b20ee1834742381f99081334
// input: apps/web/app/(main)/self-media/automation/page.tsx 1f2f4a23235c126ea83b48400e2c644e365051ae5157c99d53f3af8e96ab3f75
// input: apps/web/app/(main)/self-media/koubo/page.tsx 8c6b875708a51037fff77120c4d98822a57389df8239117eecd37a4788a15e3c
// input: apps/web/app/(main)/self-media/wechat/page.tsx 0545758aaf49a8ba73d6a947daf7ac449ab0fe507b3519b370889b8149a2e281
// input: apps/web/app/(main)/services/page.tsx b54ca5c46d6700ea0fd78c5cac5efde5d04098a2be51feba7d745667d6dc7c8b
// input: apps/web/app/(main)/settings/account-deletion/page.tsx 0e4d50919617a426b6b6c5030a75c41e8edd1735c5dc2a9966a4e3809a52bce3
// input: apps/web/app/(main)/settings/activity/page.tsx a35e1370334538124ba05b9f8cc81fa21092405bb2d88f79ed8b696b587661f0
// input: apps/web/app/(main)/settings/agent-security/page.tsx 737c23b973f0c007887ff18ca25c53f7a7a99d5793249a221056e9e20cb055c3
// input: apps/web/app/(main)/settings/api-keys/page.tsx 64eb416eb0f634d712d8ae232d5b8c03fb584b07493ec184f93ed7efc412ebe4
// input: apps/web/app/(main)/settings/appearance/page.tsx 199097608a2beee7b756426e901ffea1d4ea587643745c32078666a2daef27e5
// input: apps/web/app/(main)/settings/authorizations/page.tsx 7a375a269cfa8680c784b8d3aaa028c3e09f15488872d70fa681cecf99653662
// input: apps/web/app/(main)/settings/billing/page.tsx 5145dfa1092399bd8f61932291678680b857a5f161e321e66d3a4bb7e9b1d7a3
// input: apps/web/app/(main)/settings/connected-accounts/page.tsx c66d5be4924bbd27a2658f45a82cc5d5de73e642830f13769e4d74337d0a6435
// input: apps/web/app/(main)/settings/dashboard/page.tsx 683e097529e81c8d94fbc9b65845f665a2abb4b5b2a833b9b3b149a6b090fe4b
// input: apps/web/app/(main)/settings/data-export/page.tsx df0b888d8258194d57dfca076582fcdcff363236d5de93f2d628232d2c765b4f
// input: apps/web/app/(main)/settings/data-rights/page.tsx c9649f469ddc953489c0a8bea27434270c31856737db3068ab2e1f2539a6c40a
// input: apps/web/app/(main)/settings/devices/page.tsx 7f0e00e1f874f58299151072cb403c26150b6fd15c2758bef8c1d52a1d707acc
// input: apps/web/app/(main)/settings/gateway/page.tsx 4eef35b03c2dbdef89ee8baff5d817d53877f8ba5b13218e177ea03a6fd1049e
// input: apps/web/app/(main)/settings/icp-record/page.tsx 6524629dc5a9d07d534922c7c447a7ad8e5f18f3fcb2540fe5a81bc69c287d4e
// input: apps/web/app/(main)/settings/import/page.tsx 877a5cf3893b384610366244444b1eb86d8d567ee72420bcc56e47bd01d130db
// input: apps/web/app/(main)/settings/llm/page.tsx 44e65d6154b30768301dc12175cdd7fd51825dba2744fc4a8035c7ad723db1f9
// input: apps/web/app/(main)/settings/login-security/page.tsx 8e11800a174cd61dd0a9d0baac19d35c95d00d90dc89367f1aabce8a50b7df05
// input: apps/web/app/(main)/settings/model-record/page.tsx 3b22aff08cb640bc071cc56645841d003d647d3a8a029956437557631007c23d
// input: apps/web/app/(main)/settings/notifications/page.tsx 2302c9318f4fa31ff9a427f272b20fd3ec841e5166229e7444ddee171ac15f54
// input: apps/web/app/(main)/settings/page.tsx 12113a6701771e1079e007b2529a3cb45402a637eef44989d22942fc6fd0bc8e
// input: apps/web/app/(main)/settings/preferences/page.tsx 51475bcabd4a0a0fa4ace4b81225227f9ac4e56ed5e298b96c798fb9d7564f28
// input: apps/web/app/(main)/settings/privacy/page.tsx b33ffed42f185de95451eea3c278001eeff720cfe99143f2d2a42345649699d6
// input: apps/web/app/(main)/settings/security-log/page.tsx 2c79f67862395aa8dc8cbcff8a6ae87cc7e4a72895fefa4c963ee310c9aa9cf1
// input: apps/web/app/(main)/settings/tenant-apps/page.tsx 23fcec88c27319829b3194970046b8e353395f6eabb1a0d6b2580a1c726cf51e
// input: apps/web/app/(main)/settings/usage/page.tsx 07ef54b204561a9c6cda33f325410b673cbf1e4e860c54f13da41b576eaf52d5
// input: apps/web/app/(main)/share/[code]/page.tsx 167c448e4b4a8fc29be5687451d9507f01ee71ce9633cc34fae01875dea45992
// input: apps/web/app/(main)/share/page.tsx d5df784435de4fdc6af70d10d3c1dedeaa4359289d56e9d4da7778f0acddb552
// input: apps/web/app/(main)/skills-market/[id]/page.tsx 22c9297245a249350e204aacc1e1e978198704afda124abd0e11d6e06c91f8f9
// input: apps/web/app/(main)/skills-market/earnings/page.tsx 8575424fda1014b4e6c65cb4706dd334daf92f139fe155cde776fce795b7c47f
// input: apps/web/app/(main)/skills-market/page.tsx 141187001cb72361a16881334e39beca3d32e0fea9f97b662200ac9d3e60666a
// input: apps/web/app/(main)/skills-market/purchases/page.tsx 53b89caad075b025d4a54f6bd6aea7a2bd3155d2d7aa8b0e50a59bdafc982865
// input: apps/web/app/(main)/skills/market/page.tsx 7c80d0cadb9c46a054ad9376af1a14e3db5518982f89611323ac4e631d3fabc8
// input: apps/web/app/(main)/skills/page.tsx 38765932b5d79e111a9d91fa22317363d4be64742dd17ae1e1d012e9cd098f40
// input: apps/web/app/(main)/spec/[id]/page.tsx aa87c22226e7b4f4618429c44041536bd60b8774b1a7109580b93eadb0363876
// input: apps/web/app/(main)/spec/generate/page.tsx 5c6c4d5b27e1d1c7c6306457fbaf6650a9df873c14c1be71bf5481d9d61b6c20
// input: apps/web/app/(main)/spec/page.tsx b3adc5647058518b39b5aaa3ab2b5ae8b13071d35aa59aee850f13c4d4363930
// input: apps/web/app/(main)/spec/templates/page.tsx 523741f9b7659d5b19d0011d6a146ac13e771bce41082a2b194564e4279827f9
// input: apps/web/app/(main)/sponsor/page.tsx e1d0251b33321dc4220e68baad4ac5a70aff6eff218c8a4fa22c42412098556d
// input: apps/web/app/(main)/start/page.tsx 87d0ab1e9758b4a49012a15648ae7f1c58ef7e665fa44469cb21e8c7ebe83a29
// input: apps/web/app/(main)/stock/page.tsx 7be99bf73b0a8126462d976449dcd0301c22a7a9b7897b3b92f958f61affc255
// input: apps/web/app/(main)/student/certificates/page.tsx 8c3a425c339c83e9f54180c798f6e558bbb6634d7d39bdc36ab782f219e062cc
// input: apps/web/app/(main)/student/my-articles/page.tsx bfd4bc6c71daa5746c2f8b3eef57a8f99d9ed5f22d6cf785dfc7023786f71b0c
// input: apps/web/app/(main)/student/my-asks/page.tsx 862d36669a7ca92d4096102a0d4edd1ff42c6a6bcec815ca0daebae0eff42044
// input: apps/web/app/(main)/student/my-circles/page.tsx a62311d221bf5a94e54b6a764d0a88ae4187d57e4671471a0feaf00645b09e49
// input: apps/web/app/(main)/student/my-comments/page.tsx 9a9f627cf08ad71281405c31d3c1869906aa1de5dfb7ec7ef35c9227052c82cb
// input: apps/web/app/(main)/student/my-lessons/page.tsx 1971e269cce5a57a7b74c2355c34fbe838a43e893f3430a3664685a0504e53f3
// input: apps/web/app/(main)/student/my-resources/page.tsx bf231e2390f94da00ee59649ed53da2196eb49f5950daa5b70e32dd4a58c9573
// input: apps/web/app/(main)/student/notes/page.tsx 8eb7e4ca8dc6baf0d083778d10f4a3f74628a35b2eef22600e3f1f9edcfed1b6
// input: apps/web/app/(main)/student/offline-records/page.tsx cfe32632645752cf1cbc88b62b15fc0034510629a6837430527d56f819ef15a5
// input: apps/web/app/(main)/student/page.tsx 6b3a7476cd86536d6a3a066e8110fd5af135f7fdd0063d3bdb46704bdf051c14
// input: apps/web/app/(main)/student/papers/page.tsx 4a91c82b358b71e9b038c0a09801dcdf28c76f222bdddc0095135d53d6836cc7
// input: apps/web/app/(main)/student/wrong-book/page.tsx 8fae3d1b5f4637c73a3890bf509f0bd17caef4f5dc3c6345803d2969857a6607
// input: apps/web/app/(main)/subagents/detail/page.tsx 984254f7629aa023a7c03c41296bd1170dd8a986e7d14635b8beb70d4b844a35
// input: apps/web/app/(main)/subagents/dispatch/page.tsx 5aef88d1913fbe3697c2eaae09179e3c501db547c94cacd79860e9785baf2a78
// input: apps/web/app/(main)/subagents/page.tsx 8fcf3d04b427935eec2430f4dde4ce155b1deed39ddc15d38589d93b96cf81c3
// input: apps/web/app/(main)/subagents/topology/page.tsx 609fb6028d39528b8eff849ffe08e8c0cd2fe894edbb85080498cb2b431574f3
// input: apps/web/app/(main)/subscriptions/page.tsx 3f9025e33cc27dae85d9ab934f480dcd3aae89efe70352f6eca71e9124d20150
// input: apps/web/app/(main)/super-agent/page.tsx de0de2ff9b08f95273b78cf0a8259dff9686bbbb913c980fe8cd6687dc56514b
// input: apps/web/app/(main)/support/page.tsx 28afb41ed2aca18f79437d858b98a9635b69a32be03d8359e043ff07c37f05bd
// input: apps/web/app/(main)/tags/[slug]/page.tsx 93876ba68f8766c29fc1a08ffad8b2275c8bd4c1a93e8eb39c557ade8c4c7336
// input: apps/web/app/(main)/tags/page.tsx 3bde9a4c74f9d2d5b7c47b12c663ace857f439ffcce3b9936f45fb9161548fc8
// input: apps/web/app/(main)/task-receiver/page.tsx d2f7ec24e0bcc2e4290862e6e996b4e4ea9c9a632e5cc9839b542a31089f718f
// input: apps/web/app/(main)/team-knowledge/page.tsx 4803178f5f5b7088709f655dfa92189fe99589aa987ca4371bf856eb3f86f4f2
// input: apps/web/app/(main)/team-memory/page.tsx 516467fd339105572e75bc19466d4e114d1124f8e092c312913d51ed563c6d5e
// input: apps/web/app/(main)/teams/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/teams/page.tsx fc3e02efe1bc28d96f7761cf1c82c95f1fef7b1f2c8e8d42a8f204309a2e4bae
// input: apps/web/app/(main)/token-value/page.tsx 50c469d06c6f561f443ad83cbb202f098e8d0d4a8ad3f461af301844d48711b5
// input: apps/web/app/(main)/tools/page.tsx cd461cfe91d9d6e29fe239c01deed96f707ea661a70c795fda3424a5c09441a8
// input: apps/web/app/(main)/tools/pdf/convert/page.tsx 054b1743f0143185813f1a0603b31fc22fbdad8d0c626ed700e44d6b69ee5e9b
// input: apps/web/app/(main)/tools/pdf/merge/page.tsx c9f4fdbb9f2cd66760862f40cb82e8dd79b1c853a1b67a6cfe917915c242f3dc
// input: apps/web/app/(main)/tools/pdf/page.tsx 0a5f1015b77ff997972327178f4d1ecdc19d74bcb6f99c057721d6719df2d540
// input: apps/web/app/(main)/tools/pdf/split/page.tsx 742ddc38ca17cc8947ff79991a92cba08f6b01c005668de6c28bbd4eac5ce72f
// input: apps/web/app/(main)/tools/pdf/watermark/page.tsx b9baa071ead7df32ba0150386a488faf4d643e5b127fcbfb15e62c2c06b33b1d
// input: apps/web/app/(main)/tools/voice-stt/page.tsx 342b55c102a295d722004bac047b6c525b92afafeb9ee771803260dbd42a5655
// input: apps/web/app/(main)/topics/page.tsx 2e3be02eaf5706161541965382120e9a3f2813091479a8700f9f063e082e1b61
// input: apps/web/app/(main)/traders/page.tsx 687a1293bf796d7d5bba84e3f86bd686e8cf09b68e463c5fbeb9d53b5a4aff9a
// input: apps/web/app/(main)/use-cases/ai-design/page.tsx 85e1f44d82a0335be4160e5e4609d34b46f37084f6c8f31f928b6d81c72f018f
// input: apps/web/app/(main)/use-cases/ai-edu/page.tsx 6e41c9c1f6d53a929d4d4f96b4785dc8a6735a851f722b26b7302dd5410e2b4e
// input: apps/web/app/(main)/use-cases/ai-marketing/page.tsx b73d71ec683b07d54d9cef803ddbe893d9529a4686d2f4ace959039436974750
// input: apps/web/app/(main)/use-cases/ai-research/page.tsx 72efa7761b201f390cd59fd63d1f5f1552c2b85ff3fdcc5264029791a7f7bb76
// input: apps/web/app/(main)/use-cases/ai-translation/page.tsx 295bc07ae61d3cde353f8c40f3593535b5c5db1cf29cd8b2f15a31c75a378e28
// input: apps/web/app/(main)/use-cases/code-assistant/page.tsx 218068c6fcb84aefaa1b74d7cbe595aebe823c478476c61a02cef7996c6646ff
// input: apps/web/app/(main)/use-cases/content-generation/page.tsx 6cbc7ec9be77fbb4c3c2bda3e8816947da4838770e68d62b448099214e0ca51f
// input: apps/web/app/(main)/use-cases/customer-support/page.tsx 7f2da7242c72f11346a2e224deeb2066db253dde8becf70ccc821728f0a09e07
// input: apps/web/app/(main)/use-cases/data-analysis/page.tsx 32d54452a74d389ed51bb9e21d2773a4c084456c1a948eed2ebee934d5f68a22
// input: apps/web/app/(main)/use-cases/hr-recruiting/page.tsx 9e6b5387c9b89857c77b5cecac82233e0133a2bd7620529cdbabf70d4e0bd839
// input: apps/web/app/(main)/use-cases/it-ops/page.tsx 88d9c1a7b0b3ca63a6236efed320ebf56eaed1aa2b4363e0f131f730ea5a95a3
// input: apps/web/app/(main)/use-cases/knowledge-base/page.tsx 7a9d2455c6beb6d10b4cfb21288b1cedc77558ea43a12837c100010aeaf94095
// input: apps/web/app/(main)/use-cases/market-analysis/page.tsx 428c9e069b6ce853a23936fbaf0335432516db498c6dbb0d35821119b2597506
// input: apps/web/app/(main)/use-cases/page.tsx 62c810dfbfc5f8e95fa0ac61579de476cc9a2e607f2013268758e33cee49dde6
// input: apps/web/app/(main)/use-cases/product-analysis/page.tsx b0f60a7ded2f7fb6fe1619800f1638fcddb96e1e230de5d362e4ed3591bac966
// input: apps/web/app/(main)/use-cases/sales/page.tsx f7bc048e2dbb01b038ee0d56da966b7299a315f0962778fca24fb4bf1a40c15e
// input: apps/web/app/(main)/user/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/user/articles/page.tsx 65c0061806b774adcde8dbd21fb923e244c01ef1b99c7a7df4748fd4b4441e1c
// input: apps/web/app/(main)/user/ask/page.tsx 34cb75676337db48e1530e9b815869e5bbdb3c1614499ab71068b66bc1c09412
// input: apps/web/app/(main)/user/circle/page.tsx 36a17d032df22c8679fc5ef7b37c2e4228d9a2fa794d60ec55448cb2ea19f42a
// input: apps/web/app/(main)/user/comment/page.tsx a7f783fae5508533de3f7fbe3b6583245675b85effe624cfbb7852a1841ac0dd
// input: apps/web/app/(main)/user/exam/page.tsx 8ae94d55bab9392dd8a01d7d1bf501e80eb43ee4b444d9376f407d9e1b5bd1e5
// input: apps/web/app/(main)/user/fans/page.tsx 6fd5c76f4f0133ea182df6e77f9046a8b6615bad862450b027ee46b3788b330b
// input: apps/web/app/(main)/user/follow/page.tsx a62775f2c9ac0b6a6edc5df211c98f382d04bd7fcfa8397cb3cb5bda8a67a071
// input: apps/web/app/(main)/user/learn-record/page.tsx 86086473d5f4e089fed4611a75a053b95c186ac867de223f7cd80b641c5aee63
// input: apps/web/app/(main)/user/page.tsx 90e1734021e341936e8414bbeece0e57c26a418454139749805082f243b1370b
// input: apps/web/app/(main)/user/profile/page.tsx a4b6bbcdf4400facaf845f78e2ab9fa23f4b496bad95ddf959f033973b014948
// input: apps/web/app/(main)/user/qr-code/page.tsx e06e8d8b6465fc55882ba873910862cb81498829654a6e42d9f2231358b55e8d
// input: apps/web/app/(main)/user/realname/page.tsx 3af217a8efcf168cd6d85805402c92b13af922314d6e45271e73bf726055e11b
// input: apps/web/app/(main)/user/resource/page.tsx a6116526b7e0d116c341d8aa3bdf431d966bde9c81ce3faeb19521a85cec6eb6
// input: apps/web/app/(main)/user/security/page.tsx 4918a9e989591f6575e71b4e2f5b7703c59d4c4b88ef03a50c467b1a7ab811b3
// input: apps/web/app/(main)/user/sign-up/page.tsx 524d9239b1c452e1dc955a549959c16b584b8d27e9b5da6390d32040c5663bd9
// input: apps/web/app/(main)/user/subscription/page.tsx 12e6371c71330f514e19955ea08abd70cf8542211b96ca1d173707c1ee84b1ba
// input: apps/web/app/(main)/vip/credits/page.tsx fbb1598d06519e53fe28ed2a4d719e1c7922c1385ddb939e14b49daef8aa0f5a
// input: apps/web/app/(main)/vip/details/page.tsx 47d356812c1b9b7e655f24a4667a804575da06cf6b5a1c60153cf5f3a037c6e0
// input: apps/web/app/(main)/vip/enterprise/page.tsx 9a77ed05bd8efcc39257d17ab09c94753b0d1aa4b8b7cff58ad81060486ba8ff
// input: apps/web/app/(main)/vip/page.tsx 8b58f0f1e7bd5ef842d1f31c294bd7ec564ba93f1932331b713c6dc2eda5614b
// input: apps/web/app/(main)/vip/referral/page.tsx 89662fbe5f2fed5c90fd0c49552e71765d900b7d8ef2bcc5673415a361736d4c
// input: apps/web/app/(main)/vip/refund/page.tsx 53dfb1d4c995f850966e76c43b7677ffcdc13a8a672ed1ad0b22a77f51a536fc
// input: apps/web/app/(main)/vip/trader/page.tsx 1c330918623d8b2605ca3c3741cde0c6217cf2cd15ebd012055060942930d588
// input: apps/web/app/(main)/voices/page.tsx 02d4b557094b2b62caf7c5af5ce9d393ef9eaa66cacb550be1bd5adffa0ec273
// input: apps/web/app/(main)/wallet/bank-cards/page.tsx 2d55243adec5423b4b08e5b6a7315f24d4c9978591624231cdab3f9b8e98c824
// input: apps/web/app/(main)/wallet/page.tsx fb8b38c3aaa5ffb8c2f2475f1ddbe3bc5623f679a015b390ab5428afac309638
// input: apps/web/app/(main)/wallet/recharge/fail/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/wallet/recharge/page.tsx d8a6e5398125764a49e9f74049dd0405b5dd21735854e51628c8300254942d1c
// input: apps/web/app/(main)/wallet/recharge/success/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/(main)/wallet/withdraw/page.tsx 314dcb550abb9c55bcab19a83873239d43f4f8f895b7e652be5caffdcc80c2f3
// input: apps/web/app/(main)/wallet/withdraw/records/page.tsx 6d90db1ff6f925507f64a96e34624297d2c441635f7eacd53d5202a2b7cc7832
// input: apps/web/app/(main)/web-tools/page.tsx c3e49c77b38364c424750aa52f55f41c6661a7bf6c482404b13a8dd1a56c768a
// input: apps/web/app/(main)/workbuddy-reset/page.tsx e8f6797d00dab9b1c71316e7fdc7d1ab2ea7681389e824bdf61f59a7582aff37
// input: apps/web/app/(main)/workflows/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workflows/instances/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workflows/page.tsx fc504ecccb06a7ca96c5e469647bec33bee9efb738afa209ba2ff1be933c4344
// input: apps/web/app/(main)/workspace/[id]/page.tsx ed930c0449c1156144740feb073188f994aec8a47595264ce126920f534e594f
// input: apps/web/app/(main)/workspace/page.tsx 6f21de0b5bfaa2dfa7cc0abdeb2e755b1d7fed238c6cd685d2b2c5271ead673d
// input: apps/web/app/(main)/workspace/permissions/page.tsx 27f801153b539e33ac76d4f476573b5b548db246383e39a717579eaa1b3eb310
// input: apps/web/app/(main)/zh-TW/use-cases/ai-design/page.tsx 100a13878b640459de9a67af4b1e88c892f6e6dd4585ccfd5d90b6b53fdbda44
// input: apps/web/app/(main)/zh-TW/use-cases/ai-edu/page.tsx e47add77c2d683ea91a78213fffc8622c43ca264924a13b0898fef65d34d2808
// input: apps/web/app/(main)/zh-TW/use-cases/ai-marketing/page.tsx eb0457c9e7b31fdbe7c9815853ded71c4b98acf9612f73b22478ee800c0fe846
// input: apps/web/app/(main)/zh-TW/use-cases/ai-research/page.tsx 59e3ef5208cdb9a7e3ca3010235b4c0a54f8c8835c8effb5471dbf271324b4a4
// input: apps/web/app/(main)/zh-TW/use-cases/ai-translation/page.tsx 67ea79a081a8f11a2bf65766d48e3ca8f13252ccff8472bfd305f8ca9b1ab8c5
// input: apps/web/app/(marketing)/page.tsx 439650cb0c011d0baed59f6c824cd47221eaffaf686f22fb79118eefd1b4d9df
// input: apps/web/app/(pilot)/shared-pilot/page.tsx 5410f17485b9154bd4eba50fc432883bf9215d264f0bcac3d0906549235ba899
// input: apps/web/app/browser-pip/page.tsx a698e3124224fcc0ef69cadd6004e91a50090b2ba44a55ed2db654a74810526a
// input: apps/web/app/e2e-harness/markdown-stream/page.tsx da979112451fb93b65b21a631fb27e6c3fcfeb2d8f9a89f7f69d12a52cd98f13
// input: apps/web/app/en/agents/page.tsx 10b327a0a31a1070ebd2fa5262363dc7788bd1ecfa139540eac3a370d131d68f
// input: apps/web/app/en/docs/page.tsx 29cce924cad158fdb8d729bc12c5499660cdee254159efe39e506153951e0e0d
// input: apps/web/app/en/models/page.tsx c803fb9bee56402a15715981b93bbfd515dd1c0095f5143bc6dd1a9557624002
// input: apps/web/app/en/page.tsx 8ebc84caacc2af475fd9ca0fbaa012de7f4ec701da887e5c809d3840e4a220a7
// input: apps/web/app/en/pricing/page.tsx 605746de919c6b6c481875364a93cc5e699c56981537a0aeea9d276ecf5af6e0
// input: apps/web/app/forbidden/page.tsx 7e66da391b84e4d0d9f04663f7080dd7ac926b44bd5823780a5e3bd88d9d990f
// input: apps/web/app/gen-ui-audit-verify/page.tsx 23578c6aae8c3e37d2d647684a37dffa129e7275846fd5424ea050ff8e43e8b2
// input: apps/web/app/h5/share/[code]/page.tsx 167c448e4b4a8fc29be5687451d9507f01ee71ce9633cc34fae01875dea45992
// input: apps/web/app/login/page.tsx 3f64d0db525b883d412f8b20361a03067da26adac4823aeec328fd0ff74e89b5
// input: apps/web/app/m/master/page.tsx e864447ff8669cf75da072d3b31ea466414d46189fb7e04da4bf8b23b4894ed9
// input: apps/web/app/sso/[provider]/page.tsx fd34930f90d675b52341e38b24b81dd11ee6927b07fba100795a7406f63b748a
// input: apps/web/app/sso/auth/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/sso/dingtalk/page.tsx 64f99922068bb205c61f970f25e60d57130099226a50b9e87cdda19264463459
// input: apps/web/app/sso/login/page.tsx 21481e01d3da5a4832d7862a1e6fef62bcedd41cfdee76c0da05580892053077
// input: apps/web/app/sso/mobile-auth/page.tsx f6c51a1ea23764b025e27b0dcd5af679feb42a42404a08dd4b0c905e2b2dcfc0
// input: apps/web/app/sso/redirect/page.tsx bdf4f937090bbd2036ff68e338493a2c33db74535aea56f609dede6afd68cec5
// input: apps/web/app/sso/register/page.tsx 832f3347693415d4fce788faeffb0d9441afed480364754afa506b881ca5ceae
// input: apps/web/app/sso/wecom/page.tsx 35efcf616fc264c76204fb3d155f464682cd239b37965652b930391e0e7144b6
// input: apps/web/app/status/page.tsx c842453b730d7f1900cb2723349c0f04f3838277459f95b9269ea2cdfb66111f
// skipped: excludedTopSegments(sso|h5|api)=9 pages; duplicatePaths(保留先扫描到的)=0
// generatedAt: 2026-12-11T00:43:45.108Z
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
  { path: '/admin/monetization', param: false, group: 'admin' },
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
  { path: '/admin/vip-enterprise-leads', param: false, group: 'admin' },
  { path: '/admin/vip-funnel', param: false, group: 'admin' },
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
  { path: '/company', param: false, group: 'company' },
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
  { path: '/master-float', param: false, group: 'master-float' },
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
  { path: '/publish', param: false, group: 'publish' },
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
  { path: '/vip/credits', param: false, group: 'vip' },
  { path: '/vip/details', param: false, group: 'vip' },
  { path: '/vip/enterprise', param: false, group: 'vip' },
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

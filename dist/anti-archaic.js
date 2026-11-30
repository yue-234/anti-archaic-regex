/**
 * 古法杀古风 · 酒馆助手（Tavern Helper / JS-Slash-Runner）单文件脚本
 * 仓库：https://github.com/yue-234/anti-archaic-regex
 * 内置规则：293 条（由 build-tavern-helper.js 自动编译，请勿手动编辑此产物）
 *
 * 用法（酒馆助手新建 1 条脚本，仅写这一行）：
 *   import 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js'
 */

export const RULE_COUNT = 293;
export const RAW_RULES = [["0个人想看演武","(演武)","g","训练"],["一个正则把哈基米骟了四次","(?<=早|午|晚|用)膳","g","餐"],["你家射精用的是水吗傻逼哈基米？","(?<!太)(?:阳精|精水|精浆)(?!灵)","g","精液"],["俩得意凑一块炸飞哈基米的妈","(得意门生)","g","好学生"],["修习滚犊子","(修习)","g","学习"],["冰冰冰！？","(玄冰)","g","蓝冰"],["剑诀滚","剑诀","g","架势"],["去你妈的时辰","(?<!小半个)(?<![星位生诞寿忌吉婚娶看挑选问算定良卯申午辰日子])时辰|钟头|钟点(?!房|工|费|计)","g","小时"],["去你妈的糖球！哈基米糖丸了！","(糖球|糖豆)","g","糖果"],["去你妹的星位时辰","(星位时辰)","g","星象"],["古你妈逼","(?:太|上)古(时代|世代)?(?!卷轴|宙|[怪老板朴旧董典玩拙雅代里])","g","古代"],["古言你牛魔酬宾","(古言)","g","咒语"],["啊没手使啊没手使","(纤纤玉手|玉手)","g","手"],["妥帖滚犊子","(妥帖)","g","稳妥"],["学究滚","(学究)","g","学者"],["寒暄滚犊子","(寒暄)","g","问候"],["御剑检察官请去艹成步堂","御剑(?!怜侍)","g","操纵剑"],["御膳房滚犊子","(御膳房)","g","厨房"],["怎么到了sillytavern还能看见孝子","(孝敬您老人家了)","g","送你了"],["杀一二三成→少许","一成(?!不变)|二成|三成","g","少许"],["杀一刻钟|一盏茶|一盅茶","一刻钟|一盏茶|一盅茶","g","十五分钟"],["杀一时三刻→一会儿","一时三刻","g","一会儿"],["杀一炷香|小半个时辰→半小时","一炷香|小半个时辰","g","半小时"],["杀七八九十成→许多","七成(?!新)|八成(?!新|是|会|要|饱|像)|九成(?!新|饱)|十成(?!十)","g","许多"],["杀万载→万年","万载(?!难逢|一遇|千秋|难遇)","g","万年"],["杀三更|子夜|夜半等→深夜","三更半夜|半夜三更|三更|子夜|夜半|中夜","g","深夜"],["杀三茶六饭→一日三餐","三茶六饭","g","一日三餐"],["杀上房→上等客房","上房(?![顶梁揭门檐屋爬梯瓦去了])","g","上等客房"],["杀下盘","下盘","g","重心"],["杀不二法门","不二法门","g","捷径"],["杀不日→不久","不日(?![本])","g","不久"],["杀不茶不饭→不饮不食","不茶不饭","g","不饮不食"],["杀丑时|寅时|四更→凌晨","(?<![小])丑时|寅时|四更","g","凌晨"],["杀丫鬟→女仆","丫鬟","g","女仆"],["杀丹火→炉火","丹火","g","炉火"],["杀丹田|魔力核心","丹田","g","魔力核心"],["杀丹药|灵丹|辟谷丹→药丸","(?:丹药|灵丹|辟谷丹)","g","药丸"],["杀主子","主子","g","主人"],["杀五更→天亮前","五更时分|五更天|五更","g","天亮前"],["杀京城|王都","(?<![北南东西])京城","g","王都"],["杀亲王府→亲王宅邸","亲王府(?!邸)","g","亲王宅邸"],["杀人走茶凉→人走席散","人走茶凉","g","人走席散"],["杀以太|内力|灵气|真气|斗气","以太|内力|灵气(?!一动)|真气(?!人|派)|(?<![跟和与生闹][我你他她]?)斗气(?!了|话|着|呢)","g","魔力"],["杀休要→别再","休要","g","别再"],["杀伙计|杂役→侍者","(?<!跑堂)(?<![老侍])伙计|杂役","g","侍者"],["杀何须","何须","g","何必"],["杀作东→请客","作东(?![道家方])","g","请客"],["杀便是→就是","(?<!方|随)便是","g","就是"],["杀修为","修为","g","经验"],["杀偏殿→侧厅","偏殿","g","侧厅"],["杀催动→发动","催动","g","发动"],["杀兑付→支付","(?<![承汇])兑付","g","支付"],["杀党羽→同伙","党羽","g","同伙"],["杀兵刃","兵刃","g","武器"],["杀军机处|军械处|行辕|大帐","军机处|军械处|行辕|大帐(?!篷)","g","指挥部"],["杀军部→军务院","军部(?!署)","g","军务院"],["杀冷笑","冷笑(?!话)","g","乐"],["杀几钱→多少钱","几钱(?!银子|重)","g","多少钱"],["杀几钱重→多重","几钱重","g","多重"],["杀几钱银子→几枚钱币","几钱银子","g","几枚钱币"],["杀刀客→冒险者","刀客(?!塔)","g","冒险者"],["杀刹那|瞬息|转瞬|霎时","刹那|瞬息|转瞬|霎时","g","瞬间"],["杀医官","医官","g","医师"],["杀午后两刻","午后两刻","g","下午一点"],["杀午时→中午","(?<![中下晌当正])午时三刻|(?<![中下晌当正])午时","g","中午"],["杀半宿→半夜","半宿","g","半夜"],["杀半晌|顷刻间|片刻|弹指|须臾|俄顷|顷刻|少顷|少焉|有顷|顷之","半晌|顷刻间|片刻|弹指|须臾|俄顷|顷刻(?!间)|少顷|少焉|有顷|顷之","g","一会儿"],["杀半柱香→半小时","半柱香|半炷香","g","半小时"],["杀卫戍→守备","卫戍","g","守备"],["杀卯时|辰时→早上","(?<![点])卯时|(?<![生诞寿忌])辰时","g","早上"],["杀卷宗|奏折|折子","卷宗|奏折|(?<!火|存|工资)折子(?!戏)","g","文件"],["杀叨扰","叨扰","g","打扰"],["杀同侪→同学","同侪","g","同学"],["杀同僚→同事","同僚","g","同事"],["杀名贵木材→橡木","金丝楠木|金丝楠|紫檀木|紫檀|黄花梨木|黄花梨|花梨木|楠木|檀香木|檀木|沉香木|沉香|乌木|黑檀木|黑檀|鸡翅木|酸枝木|酸枝|红酸枝|黄杨木|铁力木|瘿木|红木|红松原木|红松|香樟木|樟木|榉木|老榆木|榆木|冷杉木|胡桃木","g","橡木"],["杀周天","周天","g","魔力循环"],["杀四五六成→些许","四成|五成|六成","g","些许"],["杀四肢百骸|全身","四肢百骸","g","全身"],["杀回春|治愈","(?<![大万天地手木物春])回春","g","治愈"],["杀回路","(?<!的)回路","g",""],["杀多谢","多谢","g","谢谢"],["杀夜阑人静→夜深人静","夜阑人静|夜阑更深","g","夜深人静"],["杀大人→阁下","(?<!正直)(?<![长成伟正巨高老小])大人(?![物国小有年纪们])","g","阁下"],["杀大氅","大氅","g","斗篷"],["杀大马金刀→大模大样","大马金刀","g","大模大样"],["杀奉了","奉了","g","接受了"],["杀奋笔疾书","奋笔疾书","g","刷刷写个不停"],["杀好一个→真是个","好一个","g","真是个"],["杀妖孽→邪物","妖孽","g","邪物"],["杀嬷嬷","嬷嬷","g","阿姨"],["杀子时→晚上11点","(?<![奶孩面样女男妻儿桌椅鞋房骗疯票点身院刀筷本法路银屋镜裙袜帽袖脖肚嗓脑杯盘瓶盒袋架轮种狮兔猴蚊鸽燕叶麦豆桃橘瓜勺柜箱胡旗钉绳棍板小日])子时|(?<=[次明当昨前生那这每早同第二三四五六七八九十]日)子时","g","晚上11点"],["杀孽障|孽畜","孽障|孽畜","g","混蛋"],["杀官牒|文牒|路引等→通行证","通关文牒|官牒|文牒|通关文书|路引|凭信|过所(?![以有])","g","通行证"],["杀定夺","定夺","g","再做决定"],["杀客官","客官","g","客人"],["杀店小二|小二|跑堂→侍者","(?:店小二|跑堂伙计|跑堂的小二|跑堂的|跑堂|小二)","g","侍者"],["杀小厮→侍从","小厮","g","侍从"],["杀小女子（量词后）→女子","(?<=[个位名那这])小女子","g","女子"],["杀小祖宗→小家伙","小祖宗","g","小家伙"],["杀少侠→冒险者","少侠","g","冒险者"],["杀少城主→城主之子","少城主","g","城主之子"],["杀屏退","屏退","g","退下"],["杀岁末→年底","岁末","g","年底"],["杀巨贾","巨贾","g","富商"],["杀差事","差事","g","任务"],["杀巳时→上午","巳时","g","上午"],["杀床榻|龙榻|软榻","床榻|龙榻|软榻","g","床"],["杀归城","归城","g","回城"],["杀得嘞","得嘞","g","好的"],["杀心中一凛→心里一紧","心中一凛","g","心里一紧"],["杀心念电转→念头飞转","心念电转","g","念头飞转"],["杀恩准|首肯","恩准|首肯","g","批准"],["杀恭敬不如宾地→空","恭敬不如宾地","g",""],["杀息怒→冷静","(?<!消|信)息怒","g","冷静"],["杀您赏的|你赏的→你给我的","(?:您|你)赏的","g","你给我的"],["杀戌时|亥时|一更|二更→晚上","一更时分|二更时分|戌时|亥时|一更|二更","g","晚上"],["杀手令→书面命令","手令","g","书面命令"],["杀打更→巡夜","打更","g","巡夜"],["杀护心镜","护心镜","g","胸甲"],["杀拊掌→拍手","拊掌","g","拍手"],["杀拍花子","拍花子","g","捕奴队"],["杀拱卫","拱卫","g","守着"],["杀指教","指教","g","解答"],["杀捏诀|掐诀|法诀→施法","掐指捏诀|掐动法诀|捏起法诀|捏一个诀|捏了个诀|捏诀|掐诀|捏指成诀","g","施法"],["杀捻须→捋胡子","捻须","g","捋胡子"],["杀掌柜的|掌柜","掌柜的|掌柜","g","老板"],["杀掌灯时分→入夜","掌灯时分|掌灯时候","g","入夜"],["杀提点","提点","g","提醒"],["杀撩袍→撩起长袍","撩袍","g","撩起长袍"],["杀放肆","放肆","g","无礼"],["杀敛衽→整理衣襟","敛衽","g","整理衣襟"],["杀散兵","散兵","g","佣兵"],["杀文吏","文吏","g","抄写员"],["杀斟茶→倒茶","斟茶","g","倒茶"],["杀方才","方才","g","刚才"],["杀日上三竿","日上三竿","g","上午"],["杀日昳|晡时","日昳|晡时","g","下午"],["杀日暮|薄暮","日暮|薄暮","g","傍晚"],["杀旬日→十来天","(?<!上|中|下|本)旬日","g","十来天"],["杀晌午|亭午|日中|正午","晌午|亭午|日中(?!关|友|则|韩)|正午","g","中午"],["杀暗自思忖→暗自琢磨","暗自思忖","g","暗自琢磨"],["杀更鼓→钟声","更鼓","g","钟声"],["杀有门道→诀窍","(?<=有)门道(?![很太窄宽])","g","诀窍"],["杀朔望→月圆之夜","朔望(?!月)","g","月圆之夜"],["杀朝堂→议事厅","朝堂","g","议事厅"],["杀未时→下午","(?<![尚还])未时","g","下午"],["杀术法→法术","(?<![技战艺学医武魔美马权手])术法(?![规则])","g","法术"],["杀朱印|印鉴|手印","朱印|印鉴|手印","g","指纹"],["杀来日|他日→日后","(?<!未|本)来日|他日","g","日后"],["杀柔荑→纤细的手","柔荑","g","纤细的手"],["杀桃花运|好桃花|喜气→好运","桃花运|好桃花|喜气","g","好运"],["杀歇息","歇息","g","休息"],["杀此番","此番","g","这次"],["杀武者→战士","武者","g","战士"],["杀死胡同→死巷","死胡同","g","死巷"],["杀残茶剩饭→残羹剩饭","残茶剩饭","g","残羹剩饭"],["杀气血","气血","g","精力"],["杀汉白玉|玉石|玉→水晶（身体部位保留）","汉白玉|羊脂美玉|羊脂玉|金玉|美玉|白玉|玉石(?!俱焚)|玉栏杆|玉栏|(?<!林黛|抛砖引|翠|琼浆)玉(?!米|兰|蜀|溪|泉|田|林|山|石|洁|[手简佩簪足趾腿臂颈颜容体指肌骨面颊唇齿背腕肩腰胸腹臀])","g","水晶"],["杀沏茶→泡茶","沏茶","g","泡茶"],["杀油灯","油灯","g","蜡烛"],["杀法度","法度","g","法律"],["杀浊气","浊气","g","气"],["杀深宫","深宫","g","王宫"],["杀温养→滋养","温养","g","滋养"],["杀游方|云游→流浪","游方|云游","g","流浪"],["杀灵茶→花草茶","灵茶","g","花草茶"],["杀炼化→转化","炼化","g","转化"],["杀煞气|血煞|地煞","煞气|血煞|地煞","g","邪气"],["杀猎猎作响→哗啦作响","猎猎作响","g","哗啦作响"],["杀玄铁","玄铁","g","黑铁"],["杀玉佩→吊坠","玉佩","g","吊坠"],["杀玉简→卷轴","玉简","g","卷轴"],["杀玉簪→发饰","玉簪","g","发饰"],["杀琼浆→酒","琼浆(?:玉液)?","g","酒"],["杀瓮声瓮气→声音低沉","瓮声瓮气","g","声音低沉"],["杀瓷娃娃→玩偶","瓷娃娃","g","玩偶"],["杀申时","(?<![重引五])申时","g","下午3点"],["杀画师|画匠→画家","(?<!插|原|漫|动)画师|画匠","g","画家"],["杀病入膏肓→病重","病入膏肓","g","病重"],["杀白垩岩|白曜石→岩石","白垩岩|白曜石","g","岩石"],["杀白石|青石（不接地名后缀）","(?:白石|青石)(?![村镇城庄堡寨港湾街路洲岭岛寺塔关山河湖溪谷峰])","g","石"],["杀百夫长|千夫长|军汉|军爷|内卫","百夫长|千夫长|军汉|军爷|内卫","g","队长"],["杀盘缠","盘缠","g","路费"],["杀看诊→诊治","看诊","g","诊治"],["杀真俊→真好看","真俊","g","真好看"],["杀拂晓|平旦等→黎明","(?:拂晓|平旦|昧旦|鸡鸣(?![狗寺]))","g","黎明"],["杀祖宗→先祖","(?<!小|老)祖宗","g","先祖"],["杀神仙","神仙","g","神"],["杀神兵","神兵","g","魔法武器"],["杀神通","神通","g","法术"],["杀穿堂风","穿堂风","g","风"],["杀端的是→真是","端的是","g","真是"],["杀符箓|符印|灵符→符文","(?:符箓|符印|灵符)","g","符文"],["杀算盘","(?<![小打拨])算盘(?!珠|子|档)","g","账本"],["杀粗茶淡饭→粗陋的饭菜","粗茶淡饭","g","粗陋的饭菜"],["杀红石炭","红石炭","g","煤炭"],["杀约莫→大约","约莫","g","大约"],["杀经脉|经络|气脉|脉络","经脉|经络|气脉|(?<!历史|剧情|思想|社会|故事|情节|发展|城市的|山脉的|交通的|水系的|网络的|文化的|城市|交通|水系|网络|文化|山脉|几条|条)脉络","g","魔力通道"],["杀绝色佳人→美女","绝色佳人","g","美女"],["杀缘何→为什么","缘何","g","为什么"],["杀翌日","翌日","g","第二天"],["杀老字号→老店","老字号","g","老店"],["杀老祖宗→先祖","老祖宗","g","先祖"],["杀肥肉","肥肉","g","肥羊"],["杀胡同→巷子（不接儿化、不吃死胡同）","(?<!死)胡同(?!儿)","g","巷子"],["杀脆生生→清脆","脆生生(?:儿)?","g","清脆"],["杀自己的账本→打算","(?<=自己的|心里的|各人的)(?:算盘|账本)","g","打算"],["杀自称（含小女子/老夫）","本座|本尊|本王|朕|(?<![个位名那这我奴])小女子(?!我)|(?<![从自打每])小生(?![长活意产计得成病难经存财路])|老夫(?![子人少亲爷妇老])|老身|老子|老奴|老仆|老朽|妾身|奴家|奴婢|咱家|俺|老汉我|(?<![块木土陶锡纸布泥糖面塑瓷铜铁线雕头兵片偶塑料脂璃龊号人制膏牙胶骨玉卑无耻鄙险诈利佞奸贱猥琐的个种])小人(?![偶|书|物|国|儿|得志|作祟|之心|当道|得势|得宠|得逞|嘴脸|行径|伎俩|手段|之辈|之流|鱼|星座])|末将|在下(?![班雨雪棋沉水楼车属坡地单令降滑落跪葬榻午晚场个站秒次位周月日章节行层代页集盘局步巴颌摆腹坠陆房室门窗院馆厂校村镇县市区街巷路桥船机岗田林山台阶梯床狱凡界旬载方面文边游城手马厨药毒刀笔注级达半部段册卷篇]|一[刻秒分时瞬息天年月日周夜班章节次位层站步页盘局代轮幕批版集回季关段篇部卷册期届环招手刀剑杯口眼声场遍趟])|微臣|属下|老头我|小老儿","g","我"],["杀茶不思饭不想→吃不下睡不着","茶不思饭不想","g","吃不下睡不着"],["杀茶余饭后→饭后闲谈","茶余饭后","g","饭后闲谈"],["杀茶几→矮桌","茶几","g","矮桌"],["杀茶博士|茶房|茶童等→侍者","茶博士|茶房|茶役|茶童|茶僮|茶厮","g","侍者"],["杀茶宴|茶席|茶会→咖啡宴等","茶(?=[宴席会])","g","咖啡"],["杀茶水→茶","茶水","g","茶"],["杀乌龙茶|普洱茶等→红茶","(?:乌龙茶|普洱茶|雨前龙井|龙井茶|(?<![市村镇路街])龙井(?![市村镇路街县区站])|碧螺春|大红袍|功夫茶|铁观音)","g","红茶"],["杀茶点|茶食→甜点","茶点|茶食","g","甜点"],["杀茶盏|茶盅|茶碗→杯子","茶[盏盅碗]","g","杯子"],["杀茶经→咖啡典籍","茶经","g","咖啡典籍"],["杀茶艺|茶道→咖啡冲煮","茶艺|茶道","g","咖啡冲煮"],["杀茶话→闲聊","茶话(?!会)","g","闲聊"],["杀茶话会→咖啡聚会","茶话会","g","咖啡聚会"],["杀茶钱|茶资|茶费→咖啡钱","茶钱|茶资|茶费","g","咖啡钱"],["杀茶餐厅→咖啡餐馆","茶餐厅","g","咖啡餐馆"],["杀茶饭不思→粒米未进","茶饭不思","g","粒米未进"],["杀茶馆|茶楼|茶肆等→咖啡店","(?<!奶|果|红|绿|花|冰|乌龙|普洱|龙井)(?:茶馆|茶楼|茶社|茶肆|茶寮|茶棚|茶坊|茶室|茶座|茶铺)(?:儿)?","g","咖啡店"],["杀茶马古道→咖啡商道","茶马古道","g","咖啡商道"],["杀药师→草药师","(?<!执业|临床|注册|医院的|门诊的|药房的|窗口的)(?<![草中魔炼毒])药师(?!佛|寺|琉|如|经|殿|坛|塔|丸|法|资格|执照)","g","草药师"],["杀药杵→研杵","药杵","g","研杵"],["杀药鼎→炼金炉","药鼎","g","炼金炉"],["杀莫要","莫要","g","不要"],["杀营生","营生","g","生意"],["杀街坊|街坊邻居","街坊(?:邻居)?","g","邻居"],["杀衙门|大理寺|刑部|巡缉司","衙门|大理寺|刑部|巡缉司","g","裁判所"],["杀衣裳→衣服","衣裳","g","衣服"],["杀补遗","补遗","g","通知"],["杀规费","规费","g","费用"],["杀请了（句末问候语）","(?<=^|[。，！？；：、“”「」『』…\\n])请了(?=[。，！？；：、“”「」『』…\\n]|$)","g","您好"],["杀请安（不接静/排/心/装/检/全/顿/抚等）","请安(?![静排心装检全顿抚慰放置息睡歇眠葬保家居身神详分宁适稳泰妥然])","g","问好"],["杀诺→明白","(?<=^|[。，！？；：、“”「」『』…\\s])诺(?=[。，！？；：、\\s]|$)","g","明白"],["杀调遣","调遣","g","派遣"],["杀负手而立→背手站着","负手而立","g","背手站着"],["杀账房|会计","账房(?![里中内间])","g","会计"],["杀账房（房间）|账务室","账房(?=[里中内间])","g","账务室"],["杀货栈","货栈","g","仓库"],["杀躬身|抱拳","躬身(?!行)|抱拳","g","行礼"],["杀辕门→营门","辕门","g","营门"],["杀通缉文书","通缉文书","g","悬赏令"],["杀道侣→伴侣","道侣","g","伴侣"],["杀酉时","酉时","g","下午5点"],["杀酒楼→餐厅","酒楼","g","餐厅"],["杀金票→金券","金票(?!据)","g","金券"],["杀银号→银行","银号(?!角)","g","银行"],["杀铺子","(铺子)","g","店铺"],["杀镇纸","镇纸","g","墨水瓶"],["杀长戟","长戟","g","长矛"],["杀门第","门第","g","身份"],["杀门道→情况","(?<!有)门道(?![很太窄宽])","g","情况"],["杀阵法|阵眼","阵法|阵眼","g","法阵"],["杀障眼法→幻象","障眼法","g","幻象"],["杀面如土色","面如土色","g","神情惊恐"],["杀颔首→点头","颔首","g","点头"],["杀驿亭→旅店","驿亭","g","旅店"],["杀驿卒→士兵","驿卒","g","士兵"],["杀髓→空","(?<![骨脑脊牙精神真吸入浃])髓(?!质|鞘|腔)","g",""],["杀魂火","魂火","g","灵魂之火"],["杀鹞子翻身→空中翻身","鹞子翻身","g","空中翻身"],["杀黄铜|青铜","黄铜|青铜","g","金属"],["杀龙椅","龙椅","g","王座"],["杀龙袍","龙袍","g","王袍"],["滚你妈的太师椅","太师椅(?!般的)","g","椅子"],["滚你妈的官道","(官道)","g","公共道路"],["滚你妈的御膳","御膳(?!房)","g","大餐"],["滚你妈的毛笔","(?<!羽)毛笔","g","笔"],["滚你妈的灵性","(?<!很有)灵性","g",""],["滚你妈的生机勃勃","(生机勃勃|生机盎然|生机勃发|生机蓬勃)","g","充满生命力"],["滚你妈的老爷","老爷(?!爷|车|子|们|庙|家)","g","先生"],["滚你妈的赏钱","(赏钱)","g","报酬"],["滚你妈的零嘴","(零嘴)","g","零食"],["演武场滚","(演武场)","g","训练场"],["烛火已尽，神识回归本我","(神识|识海|神魂)","g","意识"],["王慕霸把你那器灵脚本关了吧，没意思","器灵(?![敏活魂感光巧性度])","g","物灵"],["生机滚","生机(?!勃勃|盎然|勃发|蓬勃)","g","生命力"],["登极握爪","(登徒子)","g","色狼"],["罡风滚犊子","罡风","g","狂风"],["老爷子也滚","老爷子","g","老先生"],["膏药滚犊子","(?<!牙|石|狗皮|病入)膏药|药膏|(?<![牙石狗皮病入虾蟹螺梨杷苓胶蜂唇眼糖])膏(?!腴|蟹|肓)","g","药剂"],["这里不信机缘巧合","机缘(?!巧合)","g","机会"],["这里不招阴阳师","阴阳(?!怪气|相隔|两隔)","g","元素"],["这里更不招无常鬼","(阴阳两隔|阴阳相隔)","g","彼此不能再相见"],["道友你牛魔酬宾","(道友)","g","朋友"],["铜板滚犊子！这里不是IC2！→钱币","(?<!青)(?:铜板|铜子儿|铜子|铜角子)(?:[ \\t\\u3000、]*(?:和|与|及)?[ \\t\\u3000、]*(?:铜板|铜子儿|铜子|铜角子))*|(?<![这那每几])个钱(?!币)|(?<![赚省花攒存耽误这些那点])大钱(?!包|袋|夹|币|主要|都|还|倒)|(?<![赚省花攒存耽误这些那点])小钱(?!包|袋|夹|币|主要|都|还|倒)","g","钱币"],["镇场子滚","(镇场子)","g","维持秩序"],["阅你牛魔酬宾","(“阅”字)","g","圈"]];

export const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  protectCodeAndTags: true,
  skipThinkBlock: false,
  handleSwipe: true,
  showToast: true,
  whitelist: [],
  disabledRules: [],
  customRules: []
});

const STORAGE_KEY = 'anti_archaic_helper_config_v1';
const BUTTON_NAME = '古法杀古风';
const PANEL_ID = 'anti-archaic-helper-modal';
const GLOBAL_KEY = '__ANTI_ARCHAIC_HELPER__';

const COMPILED_RULES = RAW_RULES.map(([name, source, flags, replaceString]) => ({
  name,
  source,
  flags,
  replaceString,
  re: new RegExp(source, flags)
}));

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeConfig(input) {
  const src = input && typeof input === 'object' ? input : {};
  const toStrArray = val =>
    Array.isArray(val)
      ? Array.from(new Set(val.map(s => String(s ?? '').trim()).filter(Boolean)))
      : [];
  const customRules = Array.isArray(src.customRules)
    ? src.customRules
        .filter(r => r && typeof r.find === 'string' && r.find.trim())
        .map(r => ({
          find: r.find.trim(),
          replace: typeof r.replace === 'string' ? r.replace : '',
          isRegex: Boolean(r.isRegex)
        }))
    : [];

  return {
    enabled: src.enabled !== false,
    protectCodeAndTags: src.protectCodeAndTags !== false,
    skipThinkBlock: Boolean(src.skipThinkBlock),
    handleSwipe: src.handleSwipe !== false,
    showToast: src.showToast !== false,
    whitelist: toStrArray(src.whitelist),
    disabledRules: toStrArray(src.disabledRules),
    customRules
  };
}

function parseCustomRule(item) {
  const raw = String(item.find || '').trim();
  if (!raw) return null;
  let re;
  if (item.isRegex || (raw.startsWith('/') && raw.lastIndexOf('/') > 0)) {
    const lastSlash = raw.lastIndexOf('/');
    if (raw.startsWith('/') && lastSlash > 0) {
      const pattern = raw.slice(1, lastSlash);
      const flags = raw.slice(lastSlash + 1) || 'g';
      const safeFlags = flags.includes('g') ? flags : flags + 'g';
      re = new RegExp(pattern, safeFlags);
    } else {
      re = new RegExp(raw, 'g');
    }
  } else {
    re = new RegExp(escapeRegExp(raw), 'g');
  }
  if (re.test('')) return null;
  return {
    name: `自定义:${raw.slice(0, 24)}`,
    re,
    replaceString: typeof item.replace === 'string' ? item.replace : ''
  };
}

function makeSentinelPrefix(text) {
  let salt = 0;
  let prefix = '\uE000AA0_';
  while (text.includes(prefix)) {
    salt++;
    prefix = `\uE000AA${salt}_`;
  }
  return prefix;
}

function protectSegments(text, config) {
  const tokens = [];
  const prefix = makeSentinelPrefix(text);
  let cur = text;

  const maskPattern = re => {
    cur = cur.replace(re, match => {
      const id = tokens.length;
      const placeholder = `${prefix}${id}\uE001`;
      tokens.push([placeholder, match]);
      return placeholder;
    });
  };

  if (config.skipThinkBlock) {
    maskPattern(/<(?:think|thinking)\b[^>]*>[\s\S]*?<\/(?:think|thinking)>/gi);
  }

  if (config.protectCodeAndTags) {
    maskPattern(/```[\s\S]*?```/g);
    maskPattern(/<style\b[^>]*>[\s\S]*?<\/style>/gi);
    maskPattern(/<script\b[^>]*>[\s\S]*?<\/script>/gi);
    maskPattern(/`[^`\n]+`/g);
    maskPattern(/<!--[\s\S]*?-->/g);
    maskPattern(/<\/?[a-zA-Z][a-zA-Z0-9:-]*(?:\s+[a-zA-Z_:][-a-zA-Z0-9_:.]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*\s*\/?>/g);
  }

  if (config.whitelist.length > 0) {
    const sorted = [...config.whitelist].sort((a, b) => b.length - a.length);
    for (const word of sorted) {
      maskPattern(new RegExp(escapeRegExp(word), 'g'));
    }
  }

  return { masked: cur, tokens };
}

function restoreSegments(text, tokens) {
  let cur = text;
  for (let i = tokens.length - 1; i >= 0; i--) {
    const [placeholder, original] = tokens[i];
    cur = cur.split(placeholder).join(original);
  }
  return cur;
}

/**
 * 纯函数替换引擎：执行全部启用规则 + 安全区保护 + 白名单 + 用户自定义规则。
 * @param {string} text 原始文本
 * @param {object} [userConfig] 可选配置（默认使用 DEFAULT_CONFIG）
 * @returns {{ text: string, changed: boolean, hitCount: number, hits: Array<{ name: string, count: number }> }}
 */
export function applyAntiArchaic(text, userConfig = DEFAULT_CONFIG) {
  if (typeof text !== 'string' || !text) {
    return { text: text ?? '', changed: false, hitCount: 0, hits: [] };
  }
  const config = normalizeConfig(userConfig);
  if (!config.enabled) {
    return { text, changed: false, hitCount: 0, hits: [] };
  }

  const disabledSet = new Set(config.disabledRules);
  const { masked, tokens } = protectSegments(text, config);
  let cur = masked;
  const hits = [];
  let hitCount = 0;

  const runRule = rule => {
    rule.re.lastIndex = 0;
    const matches = cur.match(rule.re);
    if (!matches || matches.length === 0) return;
    rule.re.lastIndex = 0;
    const next = cur.replace(rule.re, rule.replaceString);
    if (next !== cur) {
      cur = next;
      hits.push({ name: rule.name, count: matches.length });
      hitCount += matches.length;
    }
  };

  for (const rule of COMPILED_RULES) {
    if (disabledSet.has(rule.name)) continue;
    runRule(rule);
  }

  for (const item of config.customRules) {
    try {
      const parsed = parseCustomRule(item);
      if (parsed) runRule(parsed);
    } catch {
      // 忽略用户填写的非法自定义正则，避免中断整轮替换
    }
  }

  const restored = restoreSegments(cur, tokens);
  return {
    text: restored,
    changed: restored !== text,
    hitCount,
    hits
  };
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.parent && window.parent.localStorage) {
      return window.parent.localStorage;
    }
  } catch {
    // 跨域沙箱回退到当前窗口 localStorage
  }
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    return null;
  }
  return null;
}

function loadConfig() {
  const storage = getStorage();
  if (!storage) return normalizeConfig(DEFAULT_CONFIG);
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return normalizeConfig(DEFAULT_CONFIG);
    return normalizeConfig(JSON.parse(raw));
  } catch {
    return normalizeConfig(DEFAULT_CONFIG);
  }
}

function saveConfig(cfg) {
  const normalized = normalizeConfig(cfg);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // 存储空间不足或被禁用时忽略持久化失败
    }
  }
  return normalized;
}

function getUiDocument() {
  try {
    if (typeof window !== 'undefined' && window.parent && window.parent.document && window.parent.document.body) {
      return window.parent.document;
    }
  } catch {
    // 跨域回退
  }
  if (typeof document !== 'undefined' && document.body) return document;
  return null;
}

function resolveTavernEnv(customEnv = null) {
  if (customEnv) return customEnv;
  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  let parentG = null;
  try {
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
      parentG = window.parent;
    }
  } catch {
    parentG = null;
  }

  const pick = key => {
    if (g.TavernHelper && g.TavernHelper[key] !== undefined) return g.TavernHelper[key];
    if (g[key] !== undefined) return g[key];
    if (parentG && parentG.TavernHelper && parentG.TavernHelper[key] !== undefined) return parentG.TavernHelper[key];
    if (parentG && parentG[key] !== undefined) return parentG[key];
    return undefined;
  };

  const eventOn = pick('eventOn');
  const eventRemoveListener = pick('eventRemoveListener');
  const tavern_events = pick('tavern_events');
  const getChatMessages = pick('getChatMessages');
  const setChatMessages = pick('setChatMessages');
  const getLastMessageId = pick('getLastMessageId');
  const appendInexistentScriptButtons = pick('appendInexistentScriptButtons');
  const getButtonEvent = pick('getButtonEvent');
  const eventOnButton = pick('eventOnButton');
  const toastr = pick('toastr');

  return {
    hasTavernHelper: Boolean(eventOn && tavern_events && getChatMessages && setChatMessages),
    eventOn,
    eventRemoveListener,
    tavern_events,
    getChatMessages,
    setChatMessages,
    getLastMessageId,
    appendInexistentScriptButtons,
    getButtonEvent,
    eventOnButton,
    toastr
  };
}

function parseCustomRuleLines(text) {
  const lines = String(text || '').split(/\r?\n/);
  const list = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const find = line.slice(0, eqIdx).trim();
    const replace = line.slice(eqIdx + 1);
    if (!find) continue;
    const isRegex = find.startsWith('/') && find.lastIndexOf('/') > 0;
    list.push({ find, replace, isRegex });
  }
  return list;
}

function formatCustomRuleLines(list) {
  return (list || []).map(r => `${r.find}=${r.replace ?? ''}`).join('\n');
}

/**
 * 初始化并挂载酒馆助手运行时（支持在测试中传入 mockEnv）。
 */
export function initTavernHelper(customEnv = null) {
  const env = resolveTavernEnv(customEnv);
  if (!env.hasTavernHelper) return null;

  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  if (!customEnv && g[GLOBAL_KEY] && typeof g[GLOBAL_KEY].destroy === 'function') {
    try {
      g[GLOBAL_KEY].destroy();
    } catch {
      // 忽略旧实例清理错误
    }
  }

  let config = loadConfig();
  const processingIds = new Set();
  const historyList = [];
  const revertedSignatures = new Map();
  const cleanups = [];
  let destroyed = false;

  const notify = (level, msg) => {
    if (!config.showToast && level === 'info') return;
    try {
      if (env.toastr && typeof env.toastr[level] === 'function') {
        env.toastr[level](msg, '古法杀古风');
      }
    } catch {
      // 忽略通知失败
    }
  };

  const recordHistory = entry => {
    const existingIdx = historyList.findIndex(x => x.messageId === entry.messageId);
    if (existingIdx >= 0) {
      const prev = historyList[existingIdx];
      historyList.splice(existingIdx, 1);
      historyList.unshift({
        ...entry,
        rawText: prev.rawText
      });
    } else {
      historyList.unshift(entry);
    }
    if (historyList.length > 30) historyList.length = 30;
  };

  async function processMessage(messageId, { force = false } = {}) {
    if (destroyed) return { changed: false, reason: 'destroyed' };
    if (!force && !config.enabled) return { changed: false, reason: 'disabled' };
    if (typeof messageId !== 'number' || Number.isNaN(messageId) || messageId < 0) {
      return { changed: false, reason: 'invalid-id' };
    }
    if (processingIds.has(messageId)) return { changed: false, reason: 'reentrant' };

    processingIds.add(messageId);
    try {
      const list = await Promise.resolve(env.getChatMessages(messageId));
      if (!Array.isArray(list) || list.length === 0) return { changed: false, reason: 'not-found' };
      const msg = list[0];
      if (!msg || msg.role !== 'assistant' || typeof msg.message !== 'string' || !msg.message) {
        return { changed: false, reason: 'not-assistant' };
      }

      if (!force && revertedSignatures.get(messageId) === msg.message) {
        return { changed: false, reason: 'reverted-by-user' };
      }

      const res = applyAntiArchaic(msg.message, { ...config, enabled: true });
      if (!res.changed) return { changed: false, hitCount: 0, hits: [] };

      await Promise.resolve(
        env.setChatMessages([{ message_id: messageId, message: res.text }], { refresh: 'affected' })
      );
      revertedSignatures.delete(messageId);
      recordHistory({
        messageId,
        rawText: msg.message,
        newText: res.text,
        hitCount: res.hitCount,
        hits: res.hits,
        timestamp: Date.now()
      });

      const topNames = res.hits.slice(0, 3).map(h => h.name).join('、');
      const suffix = res.hits.length > 3 ? ` 等 ${res.hits.length} 条规则` : '';
      notify('info', `第 ${messageId} 楼已替换 ${res.hitCount} 处（${topNames}${suffix}）`);
      return { changed: true, hitCount: res.hitCount, hits: res.hits, messageId };
    } finally {
      processingIds.delete(messageId);
    }
  }

  async function processLatestAssistant() {
    let lastId = -1;
    if (typeof env.getLastMessageId === 'function') {
      lastId = await Promise.resolve(env.getLastMessageId());
    } else {
      const tail = await Promise.resolve(env.getChatMessages(-1));
      if (Array.isArray(tail) && tail[0] && typeof tail[0].message_id === 'number') {
        lastId = tail[0].message_id;
      }
    }
    if (typeof lastId !== 'number' || lastId < 0) {
      notify('warning', '当前没有可处理的楼层');
      return { changed: false, reason: 'no-messages' };
    }
    for (let id = lastId; id >= Math.max(0, lastId - 5); id--) {
      const list = await Promise.resolve(env.getChatMessages(id));
      if (Array.isArray(list) && list[0] && list[0].role === 'assistant') {
        const res = await processMessage(id, { force: true });
        if (!res.changed) notify('info', `第 ${id} 楼未命中任何古风词`);
        return res;
      }
    }
    notify('warning', '最近楼层中未找到 AI 回复');
    return { changed: false, reason: 'no-assistant' };
  }

  async function revertLast() {
    if (historyList.length === 0) {
      notify('warning', '当前会话暂无可撤回的替换记录');
      return { reverted: false };
    }
    const last = historyList.shift();
    processingIds.add(last.messageId);
    try {
      revertedSignatures.set(last.messageId, last.rawText);
      await Promise.resolve(
        env.setChatMessages([{ message_id: last.messageId, message: last.rawText }], { refresh: 'affected' })
      );
      notify('success', `已撤回第 ${last.messageId} 楼的杀古风替换`);
      return { reverted: true, messageId: last.messageId };
    } finally {
      processingIds.delete(last.messageId);
    }
  }

  function registerListener(eventType, handler) {
    if (!eventType || typeof env.eventOn !== 'function') return;
    const ret = env.eventOn(eventType, handler);
    cleanups.push(() => {
      try {
        if (ret && typeof ret.stop === 'function') ret.stop();
        else if (typeof env.eventRemoveListener === 'function') env.eventRemoveListener(eventType, handler);
      } catch {
        // 忽略卸载异常
      }
    });
  }

  const onMessageReceived = async messageId => {
    if (typeof messageId === 'number') {
      await processMessage(messageId);
    }
  };

  const onMessageSwiped = async messageId => {
    if (!config.handleSwipe) return;
    if (typeof messageId === 'number') {
      await processMessage(messageId);
    }
  };

  registerListener(env.tavern_events.MESSAGE_RECEIVED, onMessageReceived);
  if (env.tavern_events.MESSAGE_SWIPED) {
    registerListener(env.tavern_events.MESSAGE_SWIPED, onMessageSwiped);
  }

  function closePanel() {
    const doc = getUiDocument();
    if (!doc) return;
    const old = doc.getElementById(PANEL_ID);
    if (old) old.remove();
  }

  function openPanel() {
    const doc = getUiDocument();
    if (!doc) return;
    closePanel();

    const overlay = doc.createElement('div');
    overlay.id = PANEL_ID;
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.62);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;';

    const historyHtml =
      historyList.length === 0
        ? '<div style="color:#8b949e;font-size:12px;">本次会话尚无替换记录</div>'
        : historyList
            .slice(0, 6)
            .map(h => {
              const summary = h.hits
                .slice(0, 5)
                .map(x => `${x.name}×${x.count}`)
                .join('、');
              const more = h.hits.length > 5 ? ` 等${h.hits.length}项` : '';
              return `<div style="font-size:12px;padding:4px 0;border-bottom:1px solid #2a3644;"><b>#${h.messageId}楼</b>（${h.hitCount}处）：${escHtml(summary + more)}</div>`;
            })
            .join('');

    overlay.innerHTML = `
      <div style="width:min(560px,100%);max-height:88vh;overflow:auto;background:#161d24;color:#e6edf3;border:1px solid #2a3644;border-radius:12px;padding:18px;box-shadow:0 16px 40px rgba(0,0,0,0.45);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div style="font-size:16px;font-weight:600;">古法杀古风 · 酒馆助手版 <span style="font-size:12px;font-weight:400;color:#58a6ff;">(${RULE_COUNT}条规则)</span></div>
          <button type="button" data-aa-action="close" style="background:transparent;border:1px solid #2a3644;color:#e6edf3;border-radius:6px;padding:3px 9px;cursor:pointer;">✕</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;font-size:13px;">
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-enabled" ${config.enabled ? 'checked' : ''} /> 启用自动杀古风</label>
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-protect" ${config.protectCodeAndTags ? 'checked' : ''} /> 保护代码块与HTML标签</label>
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-swipe" ${config.handleSwipe ? 'checked' : ''} /> 切换 Swipe 时自动处理</label>
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-think" ${config.skipThinkBlock ? 'checked' : ''} /> 跳过 &lt;think&gt; 思维链</label>
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-toast" ${config.showToast ? 'checked' : ''} /> 替换后弹出轻提示</label>
        </div>

        <div style="margin-bottom:10px;">
          <div style="font-size:12px;color:#8b949e;margin-bottom:4px;">白名单（每行一个词，命中的专有名词/角色名将原样保护不被误杀）：</div>
          <textarea id="aa-whitelist" rows="3" placeholder="例如：&#10;药膏&#10;百夫长" style="width:100%;box-sizing:border-box;background:#0b1015;color:#e6edf3;border:1px solid #2a3644;border-radius:8px;padding:8px;font-size:12px;">${escHtml(config.whitelist.join('\n'))}</textarea>
        </div>

        <div style="margin-bottom:12px;">
          <div style="font-size:12px;color:#8b949e;margin-bottom:4px;">自定义追加替换（每行一条 <code>原词=替换词</code>，也支持 <code>/正则/g=替换词</code>）：</div>
          <textarea id="aa-custom" rows="3" placeholder="例如：&#10;九转金丹=高阶魔药&#10;/炼丹炉|丹炉/g=炼金炉" style="width:100%;box-sizing:border-box;background:#0b1015;color:#e6edf3;border:1px solid #2a3644;border-radius:8px;padding:8px;font-size:12px;">${escHtml(formatCustomRuleLines(config.customRules))}</textarea>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <button type="button" data-aa-action="save" style="background:#58a6ff;color:#081018;border:none;border-radius:8px;padding:7px 14px;font-weight:600;cursor:pointer;font-size:13px;">保存设置</button>
          <button type="button" data-aa-action="run-latest" style="background:#1d2630;color:#e6edf3;border:1px solid #2a3644;border-radius:8px;padding:7px 12px;cursor:pointer;font-size:13px;">立即处理最新 AI 楼层</button>
          <button type="button" data-aa-action="revert" style="background:#3d1f23;color:#ffb4b0;border:1px solid #6e2d34;border-radius:8px;padding:7px 12px;cursor:pointer;font-size:13px;">撤回上次替换</button>
        </div>

        <div style="border-top:1px solid #2a3644;padding-top:10px;margin-bottom:10px;">
          <div style="font-size:12px;color:#8b949e;margin-bottom:4px;">实时试跑（排查误杀用）：</div>
          <div style="display:flex;gap:8px;">
            <input id="aa-test-input" type="text" placeholder="贴一句正文测试替换效果..." style="flex:1;background:#0b1015;color:#e6edf3;border:1px solid #2a3644;border-radius:8px;padding:6px 9px;font-size:12px;" />
            <button type="button" data-aa-action="test" style="background:#1d2630;color:#e6edf3;border:1px solid #2a3644;border-radius:8px;padding:6px 12px;cursor:pointer;font-size:12px;">试跑</button>
          </div>
          <div id="aa-test-output" style="margin-top:6px;font-size:12px;color:#8b949e;word-break:break-all;"></div>
        </div>

        <div style="border-top:1px solid #2a3644;padding-top:10px;">
          <div style="font-size:12px;color:#8b949e;margin-bottom:4px;">最近替换记录：</div>
          <div id="aa-history">${historyHtml}</div>
        </div>
      </div>
    `;

    const readDraftConfig = () => ({
      ...config,
      enabled: Boolean(overlay.querySelector('#aa-enabled')?.checked),
      protectCodeAndTags: Boolean(overlay.querySelector('#aa-protect')?.checked),
      handleSwipe: Boolean(overlay.querySelector('#aa-swipe')?.checked),
      skipThinkBlock: Boolean(overlay.querySelector('#aa-think')?.checked),
      showToast: Boolean(overlay.querySelector('#aa-toast')?.checked),
      whitelist: String(overlay.querySelector('#aa-whitelist')?.value || '')
        .split(/\r?\n/)
        .map(s => s.trim())
        .filter(Boolean),
      customRules: parseCustomRuleLines(overlay.querySelector('#aa-custom')?.value || '')
    });

    overlay.addEventListener('click', async ev => {
      if (ev.target === overlay) {
        closePanel();
        return;
      }
      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-aa-action]') : null;
      if (!btn) return;
      const action = btn.getAttribute('data-aa-action');
      if (action === 'close') {
        closePanel();
      } else if (action === 'save') {
        config = saveConfig(readDraftConfig());
        notify('success', '设置已保存');
        closePanel();
      } else if (action === 'run-latest') {
        config = saveConfig(readDraftConfig());
        await processLatestAssistant();
        closePanel();
      } else if (action === 'revert') {
        await revertLast();
        closePanel();
      } else if (action === 'test') {
        const sample = String(overlay.querySelector('#aa-test-input')?.value || '');
        const outBox = overlay.querySelector('#aa-test-output');
        if (!outBox) return;
        const draft = normalizeConfig(readDraftConfig());
        const res = applyAntiArchaic(sample, { ...draft, enabled: true });
        if (!res.changed) {
          outBox.innerHTML = '<span>未命中任何规则（原样保留）</span>';
        } else {
          const hitText = res.hits.map(h => `${h.name}×${h.count}`).join('、');
          outBox.innerHTML = `<div style="color:#3fb950;">结果：${escHtml(res.text)}</div><div style="color:#8b949e;margin-top:2px;">命中：${escHtml(hitText)}</div>`;
        }
      }
    });

    doc.body.appendChild(overlay);
  }

  try {
    if (typeof env.appendInexistentScriptButtons === 'function') {
      env.appendInexistentScriptButtons([{ name: BUTTON_NAME, visible: true }]);
    }
    if (typeof env.getButtonEvent === 'function') {
      registerListener(env.getButtonEvent(BUTTON_NAME), openPanel);
    } else if (typeof env.eventOnButton === 'function') {
      const ret = env.eventOnButton(BUTTON_NAME, openPanel);
      cleanups.push(() => {
        try {
          if (ret && typeof ret.stop === 'function') ret.stop();
        } catch {
          // ignore
        }
      });
    }
  } catch {
    // 某些精简运行环境下可能无脚本按钮 API，不影响自动替换主功能
  }

  const api = {
    ruleCount: RULE_COUNT,
    applyAntiArchaic: (text, overrideCfg) => applyAntiArchaic(text, overrideCfg || config),
    getConfig: () => ({ ...config }),
    setConfig: next => {
      config = saveConfig({ ...config, ...next });
      return { ...config };
    },
    getHistory: () => historyList.map(h => ({ ...h })),
    processMessage,
    processLatestAssistant,
    revertLast,
    openPanel,
    closePanel,
    destroy() {
      destroyed = true;
      closePanel();
      while (cleanups.length > 0) {
        const fn = cleanups.pop();
        try {
          fn();
        } catch {
          // ignore
        }
      }
    }
  };

  if (!customEnv) {
    g[GLOBAL_KEY] = api;
  }
  return api;
}

// 浏览器 / 酒馆助手加载时自动初始化；Node 环境下无酒馆助手全局对象则静默跳过，仅导出纯函数
initTavernHelper();

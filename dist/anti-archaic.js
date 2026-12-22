/**
 * 古法杀古风 · 酒馆助手（Tavern Helper / JS-Slash-Runner）单文件脚本
 * 仓库：https://github.com/yue-234/anti-archaic-regex
 * 版本：v1.3.3（三段式版本规范：v大版本.小版本.维护号）
 * 内置规则：298 条（由 build-tavern-helper.js 自动编译，请勿手动编辑 dist 产物）
 *
 * 用法（酒馆助手新建 1 条脚本，仅写这一行）：
 *   import 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js'
 */

export const SCRIPT_VERSION = "v1.3.3";
export const VERSION_REPO = "yue-234/anti-archaic-regex";
export const RULE_COUNT = 298;
export const CONFIG_SCHEMA = 'anti-archaic-helper-config-v1';
// 每项结构：[file, scriptName, source, flags, replaceString]
export const RAW_RULES = [["regex-0个人想看演武.json","0个人想看演武","(演武)","g","训练"],["regex-一个正则把哈基米骟了四次.json","一个正则把哈基米骟了四次","(?<=早|午|晚|用)膳","g","餐"],["regex-你家射精用的是水吗傻逼哈基米？ (1).json","你家射精用的是水吗傻逼哈基米？","(?<!太)(?:阳精|精水|精浆)(?!灵)","g","精液"],["regex-俩得意凑一块炸飞哈基米的妈.json","俩得意凑一块炸飞哈基米的妈","(得意门生)","g","好学生"],["regex-修习滚犊子.json","修习滚犊子","(修习)","g","学习"],["regex-冰冰冰！？.json","冰冰冰！？","(玄冰)","g","蓝冰"],["regex-剑诀滚.json","剑诀滚","剑诀","g","架势"],["regex-去你妈的时辰.json","去你妈的时辰","(?<!小半个)(?<![星位生诞寿忌吉婚娶看挑选问算定良卯申午辰日子])时辰|钟头|钟点(?!房|工|费|计)","g","小时"],["regex-去你妈的糖球！哈基米糖丸了！.json","去你妈的糖球！哈基米糖丸了！","(糖球|糖豆)","g","糖果"],["regex-去你妹的星位时辰.json","去你妹的星位时辰","(星位时辰)","g","星象"],["regex-古你妈逼 (2).json","古你妈逼","(?:太|上)古(时代|世代)?(?!卷轴|宙|[怪老板朴旧董典玩拙雅代里])","g","古代"],["regex-古言你牛魔酬宾.json","古言你牛魔酬宾","(古言)","g","咒语"],["regex-啊没手使啊没手使.json","啊没手使啊没手使","(纤纤玉手|玉手)","g","手"],["regex-妥帖滚犊子.json","妥帖滚犊子","(妥帖)","g","稳妥"],["regex-学究滚.json","学究滚","(学究)","g","学者"],["regex-寒暄滚犊子.json","寒暄滚犊子","(寒暄)","g","问候"],["regex-御剑检察官请去艹成步堂.json","御剑检察官请去艹成步堂","御剑(?!怜侍)","g","操纵剑"],["regex-御膳房滚犊子.json","御膳房滚犊子","(御膳房)","g","厨房"],["regex-怎么到了sillytavern还能看见孝子.json","怎么到了sillytavern还能看见孝子","(孝敬您老人家了)","g","送你了"],["regex-杀一二三成→少许.json","杀一二三成→少许","一成(?!不变)|二成|三成","g","少许"],["regex-杀一刻钟_一盏茶_一盅茶.json","杀一刻钟|一盏茶|一盅茶","一刻钟|一盏茶|一盅茶","g","十五分钟"],["regex-杀一时三刻→一会儿.json","杀一时三刻→一会儿","一时三刻","g","一会儿"],["regex-杀一炷香_小半个时辰→半小时.json","杀一炷香|小半个时辰→半小时","一炷香|小半个时辰","g","半小时"],["regex-杀七八九十成→许多.json","杀七八九十成→许多","七成(?!新)|八成(?!新|是|会|要|饱|像)|九成(?!新|饱)|十成(?!十)","g","许多"],["regex-杀万载→万年.json","杀万载→万年","万载(?!难逢|一遇|千秋|难遇)","g","万年"],["regex-杀三更_子夜_夜半等→深夜.json","杀三更|子夜|夜半等→深夜","三更半夜|半夜三更|三更|子夜|夜半|中夜","g","深夜"],["regex-杀三茶六饭→一日三餐.json","杀三茶六饭→一日三餐","三茶六饭","g","一日三餐"],["regex-杀上房→上等客房.json","杀上房→上等客房","上房(?![顶梁揭门檐屋爬梯瓦去了])","g","上等客房"],["regex-杀下盘.json","杀下盘","下盘","g","重心"],["regex-杀不二法门.json","杀不二法门","不二法门","g","捷径"],["regex-杀不日→不久.json","杀不日→不久","不日(?![本])","g","不久"],["regex-杀不茶不饭→不饮不食.json","杀不茶不饭→不饮不食","不茶不饭","g","不饮不食"],["regex-杀丑时_寅时_四更→凌晨.json","杀丑时|寅时|四更→凌晨","(?<![小])丑时|寅时|四更","g","凌晨"],["regex-杀丫鬟→女仆.json","杀丫鬟→女仆","丫鬟","g","女仆"],["regex-杀丹火→炉火.json","杀丹火→炉火","丹火","g","炉火"],["regex-杀丹田→魔力核心.json","杀丹田|魔力核心","丹田","g","魔力核心"],["regex-杀丹药_灵丹_辟谷丹→药丸.json","杀丹药|灵丹|辟谷丹→药丸","(?:丹药|灵丹|辟谷丹)","g","药丸"],["regex-杀主子.json","杀主子","主子","g","主人"],["regex-杀五更→天亮前.json","杀五更→天亮前","五更时分|五更天|五更","g","天亮前"],["regex-杀京城→王都.json","杀京城|王都","(?<![北南东西])京城","g","王都"],["regex-杀亲王府→亲王宅邸.json","杀亲王府→亲王宅邸","亲王府(?!邸)","g","亲王宅邸"],["regex-杀人走茶凉→人走席散.json","杀人走茶凉→人走席散","人走茶凉","g","人走席散"],["regex-杀以太_内力_真气_斗气.json","杀以太|内力|灵气|真气|斗气","以太|内力|灵气(?!一动)|真气(?!人|派)|(?<![跟和与生闹][我你他她]?)斗气(?!了|话|着|呢)","g","魔力"],["regex-杀休要→别再.json","杀休要→别再","休要","g","别再"],["regex-杀伙计_杂役.json","杀伙计|杂役→侍者","(?<!跑堂)(?<![老侍])伙计|杂役","g","侍者"],["regex-杀何须.json","杀何须","何须","g","何必"],["regex-杀作东→请客.json","杀作东→请客","作东(?![道家方])","g","请客"],["regex-杀便是→就是.json","杀便是→就是","(?<!方|随)便是","g","就是"],["regex-杀修为.json","杀修为","修为","g","经验"],["regex-杀偏殿→侧厅.json","杀偏殿→侧厅","偏殿","g","侧厅"],["regex-杀催动→发动.json","杀催动→发动","催动","g","发动"],["regex-杀兑付→支付.json","杀兑付→支付","(?<![承汇])兑付","g","支付"],["regex-杀党羽→同伙.json","杀党羽→同伙","党羽","g","同伙"],["regex-杀兵刃.json","杀兵刃","兵刃","g","武器"],["regex-杀军机处_军械处_行辕_大帐.json","杀军机处|军械处|行辕|大帐","军机处|军械处|行辕|大帐(?!篷)","g","指挥部"],["regex-杀军部→军务院.json","杀军部→军务院","军部(?!署)","g","军务院"],["regex-杀冷笑.json","杀冷笑","冷笑(?!话)","g","乐"],["regex-杀几钱→多少钱.json","杀几钱→多少钱","几钱(?!银子|重)","g","多少钱"],["regex-杀几钱重→多重.json","杀几钱重→多重","几钱重","g","多重"],["regex-杀几钱银子→几枚钱币.json","杀几钱银子→几枚钱币","几钱银子","g","几枚钱币"],["regex-杀刀客→冒险者.json","杀刀客→冒险者","刀客(?!塔)","g","冒险者"],["regex-杀分堂_堂口→分部.json","杀分堂|堂口→分部","(?<![部十几划过满])分堂(?!(?:[食皇兄弟姐妹哥表叔伯姑婶舅姨亲]|区(?!域)))|(?<![教礼食澡灵大讲祠课公厅中前后门弄学佛禅医药殿店庙阁])堂口","g","分部"],["regex-杀刹那_瞬息_转瞬_霎时.json","杀刹那|瞬息|转瞬|霎时","刹那|瞬息|转瞬|霎时","g","瞬间"],["regex-杀医官.json","杀医官","医官","g","医师"],["regex-杀午后两刻.json","杀午后两刻","午后两刻","g","下午一点"],["regex-杀午时→中午.json","杀午时→中午","(?<![中下晌当正])午时三刻|(?<![中下晌当正])午时","g","中午"],["regex-杀半宿→半夜.json","杀半宿→半夜","半宿","g","半夜"],["regex-杀半晌_顷刻间_片刻_弹指_须臾_俄顷_顷刻_少顷_少焉_有顷_顷之.json","杀半晌|顷刻间|片刻|弹指|须臾|俄顷|顷刻|少顷|少焉|有顷|顷之","半晌|顷刻间|片刻|弹指|须臾|俄顷|顷刻(?!间)|少顷|少焉|有顷|顷之","g","一会儿"],["regex-杀半柱香→半小时.json","杀半柱香→半小时","半柱香|半炷香","g","半小时"],["regex-杀卫戍→守备.json","杀卫戍→守备","卫戍","g","守备"],["regex-杀卯时_辰时→早上.json","杀卯时|辰时→早上","(?<![点])卯时|(?<![生诞寿忌])辰时","g","早上"],["regex-杀卷宗_奏折_折子.json","杀卷宗|奏折|折子","卷宗|奏折|(?<!火|存|工资)折子(?!戏)","g","文件"],["regex-杀叨扰.json","杀叨扰","叨扰","g","打扰"],["regex-杀同侪→同学.json","杀同侪→同学","同侪","g","同学"],["regex-杀同僚→同事.json","杀同僚→同事","同僚","g","同事"],["regex-杀名贵木材→橡木.json","杀名贵木材→橡木","金丝楠木|金丝楠|紫檀木|紫檀|黄花梨木|黄花梨|花梨木|楠木|檀香木|檀木|沉香木|沉香|乌木|黑檀木|黑檀|鸡翅木|酸枝木|酸枝|红酸枝|黄杨木|铁力木|瘿木|红木|红松原木|红松|香樟木|樟木|榉木|老榆木|榆木|冷杉木|胡桃木","g","橡木"],["regex-杀周天.json","杀周天","周天","g","魔力循环"],["regex-杀四五六成→些许.json","杀四五六成→些许","四成|五成|六成","g","些许"],["regex-杀四肢百骸→全身.json","杀四肢百骸|全身","四肢百骸","g","全身"],["regex-杀回春→治愈.json","杀回春|治愈","(?<![大万天地手木物春])回春","g","治愈"],["regex-杀回路.json","杀回路","(?<!的)回路","g",""],["regex-杀多谢.json","杀多谢","多谢","g","谢谢"],["regex-杀夜阑人静→夜深人静.json","杀夜阑人静→夜深人静","夜阑人静|夜阑更深","g","夜深人静"],["regex-杀大人→阁下.json","杀大人→阁下","(?<!正直)(?<![长成伟正巨高老小])大人(?![物国小有年纪们])","g","阁下"],["regex-杀大氅.json","杀大氅","大氅","g","斗篷"],["regex-杀大马金刀→大模大样.json","杀大马金刀→大模大样","大马金刀","g","大模大样"],["regex-杀奉了.json","杀奉了","奉了","g","接受了"],["regex-杀奋笔疾书.json","杀奋笔疾书","奋笔疾书","g","刷刷写个不停"],["regex-杀好一个→真是个.json","杀好一个→真是个","好一个","g","真是个"],["regex-杀妖孽→邪物.json","杀妖孽→邪物","妖孽","g","邪物"],["regex-杀嬷嬷.json","杀嬷嬷","嬷嬷","g","阿姨"],["regex-杀子时→晚上11点.json","杀子时→晚上11点","(?<![奶孩面样女男妻儿桌椅鞋房骗疯票点身院刀筷本法路银屋镜裙袜帽袖脖肚嗓脑杯盘瓶盒袋架轮种狮兔猴蚊鸽燕叶麦豆桃橘瓜勺柜箱胡旗钉绳棍板小日])子时|(?<=[次明当昨前生那这每早同第二三四五六七八九十]日)子时","g","晚上11点"],["regex-杀孽障_孽畜.json","杀孽障|孽畜","孽障|孽畜","g","混蛋"],["regex-杀官牒_文牒_路引等→通行证.json","杀官牒|文牒|路引等→通行证","通关文牒|官牒|文牒|通关文书|路引|凭信|过所(?![以有])","g","通行证"],["regex-杀定夺.json","杀定夺","定夺","g","再做决定"],["regex-杀客官.json","杀客官","客官","g","客人"],["regex-杀小二_跑堂.json","杀店小二|小二|跑堂→侍者","(?:店小二|跑堂伙计|跑堂的小二|跑堂的|跑堂|小二)","g","侍者"],["regex-杀小厮→侍从.json","杀小厮→侍从","小厮","g","侍从"],["regex-杀小女子（量词后）→女子.json","杀小女子（量词后）→女子","(?<=[个位名那这])小女子","g","女子"],["regex-杀小祖宗→小家伙.json","杀小祖宗→小家伙","小祖宗","g","小家伙"],["regex-杀少侠→冒险者.json","杀少侠→冒险者","少侠","g","冒险者"],["regex-杀少城主→城主之子.json","杀少城主→城主之子","少城主","g","城主之子"],["regex-杀屏退.json","杀屏退","屏退","g","退下"],["regex-杀岁末→年底.json","杀岁末→年底","岁末","g","年底"],["regex-杀巨贾.json","杀巨贾","巨贾","g","富商"],["regex-杀差事.json","杀差事","差事","g","任务"],["regex-杀巳时→上午.json","杀巳时→上午","巳时","g","上午"],["regex-杀床榻_龙榻_软榻.json","杀床榻|龙榻|软榻","床榻|龙榻|软榻","g","床"],["regex-杀归城.json","杀归城","归城","g","回城"],["regex-杀得嘞.json","杀得嘞","得嘞","g","好的"],["regex-杀心中一凛→心里一紧.json","杀心中一凛→心里一紧","心中一凛","g","心里一紧"],["regex-杀心念电转→念头飞转.json","杀心念电转→念头飞转","心念电转","g","念头飞转"],["regex-杀恩准_首肯.json","杀恩准|首肯","恩准|首肯","g","批准"],["regex-杀恭敬不如宾地→空.json","杀恭敬不如宾地→空","恭敬不如宾地","g",""],["regex-杀息怒→冷静.json","杀息怒→冷静","(?<!消|信)息怒","g","冷静"],["regex-杀您赏的_你赏的→你给我的.json","杀您赏的|你赏的→你给我的","(?:您|你)赏的","g","你给我的"],["regex-杀戌时_亥时_一更_二更→晚上.json","杀戌时|亥时|一更|二更→晚上","一更时分|二更时分|戌时|亥时|一更|二更","g","晚上"],["regex-杀手令→书面命令.json","杀手令→书面命令","手令","g","书面命令"],["regex-杀打更→巡夜.json","杀打更→巡夜","打更","g","巡夜"],["regex-杀护心镜.json","杀护心镜","护心镜","g","胸甲"],["regex-杀拊掌→拍手.json","杀拊掌→拍手","拊掌","g","拍手"],["regex-杀拍花子.json","杀拍花子","拍花子","g","捕奴队"],["regex-杀拱卫.json","杀拱卫","拱卫","g","守着"],["regex-杀指教.json","杀指教","指教","g","解答"],["regex-杀捏诀_掐诀等→施法.json","杀捏诀|掐诀|法诀→施法","掐指捏诀|掐动法诀|捏起法诀|捏一个诀|捏了个诀|捏诀|掐诀|捏指成诀","g","施法"],["regex-杀捻须→捋胡子.json","杀捻须→捋胡子","捻须","g","捋胡子"],["regex-杀掌柜的_掌柜.json","杀掌柜的|掌柜","老?掌柜的|老?掌柜","g","老板"],["regex-杀掌灯时分→入夜.json","杀掌灯时分→入夜","掌灯时分|掌灯时候","g","入夜"],["regex-杀提点.json","杀提点","提点","g","提醒"],["regex-杀撩袍→撩起长袍.json","杀撩袍→撩起长袍","撩袍","g","撩起长袍"],["regex-杀放肆.json","杀放肆","放肆","g","无礼"],["regex-杀敛衽→整理衣襟.json","杀敛衽→整理衣襟","敛衽","g","整理衣襟"],["regex-杀散兵.json","杀散兵","散兵","g","佣兵"],["regex-杀文吏.json","杀文吏","文吏","g","抄写员"],["regex-杀斟茶→倒茶.json","杀斟茶→倒茶","斟茶","g","倒茶"],["regex-杀方才.json","杀方才","方才","g","刚才"],["regex-杀日上三竿.json","杀日上三竿","日上三竿","g","上午"],["regex-杀日昳_晡时.json","杀日昳|晡时","日昳|晡时","g","下午"],["regex-杀日暮_薄暮.json","杀日暮|薄暮","日暮|薄暮","g","傍晚"],["regex-杀旬日→十来天.json","杀旬日→十来天","(?<!上|中|下|本)旬日","g","十来天"],["regex-杀晌午_亭午_日中_正午.json","杀晌午|亭午|日中|正午","晌午|亭午|日中(?!关|友|则|韩)|正午","g","中午"],["regex-杀暗自思忖→暗自琢磨.json","杀暗自思忖→暗自琢磨","暗自思忖","g","暗自琢磨"],["regex-杀更鼓→钟声.json","杀更鼓→钟声","更鼓","g","钟声"],["regex-杀有门道→诀窍.json","杀有门道→诀窍","(?<=有)门道(?![很太窄宽])","g","诀窍"],["regex-杀朔望→月圆之夜.json","杀朔望→月圆之夜","朔望(?!月)","g","月圆之夜"],["regex-杀朝堂→议事厅.json","杀朝堂→议事厅","朝堂","g","议事厅"],["regex-杀未时→下午.json","杀未时→下午","(?<![尚还])未时","g","下午"],["regex-杀术法→法术.json","杀术法→法术","(?<![技战艺学医武魔美马权手])术法(?![规则])","g","法术"],["regex-杀朱印_印鉴_手印.json","杀朱印|印鉴|手印","朱印|印鉴|手印","g","指纹"],["regex-杀来日_他日→日后.json","杀来日|他日→日后","(?<!未|本)来日|他日","g","日后"],["regex-杀柔荑→纤细的手.json","杀柔荑→纤细的手","柔荑","g","纤细的手"],["regex-杀桃花运_好桃花_喜气→好运.json","杀桃花运|好桃花|喜气→好运","桃花运|好桃花|喜气","g","好运"],["regex-杀歇息.json","杀歇息","歇息","g","休息"],["regex-杀此番.json","杀此番","此番","g","这次"],["regex-杀武者→战士.json","杀武者→战士","武者","g","战士"],["regex-杀死胡同→死巷.json","杀死胡同→死巷","死胡同","g","死巷"],["regex-杀残茶剩饭→残羹剩饭.json","杀残茶剩饭→残羹剩饭","残茶剩饭","g","残羹剩饭"],["regex-杀气血.json","杀气血","气血","g","精力"],["regex-杀汉白玉_玉石_玉→水晶.json","杀汉白玉|玉石|玉→水晶（身体部位保留）","汉白玉|羊脂美玉|羊脂玉|金玉|美玉|白玉|玉石(?!俱焚)|玉栏杆|玉栏|(?<!林黛|抛砖引|翠|琼浆)玉(?!米|兰|蜀|溪|泉|田|林|山|石|洁|[手简佩簪足趾腿臂颈颜容体指肌骨面颊唇齿背腕肩腰胸腹臀])","g","水晶"],["regex-杀沏茶→泡茶.json","杀沏茶→泡茶","沏茶","g","泡茶"],["regex-杀油灯.json","杀油灯","油灯","g","蜡烛"],["regex-杀法度.json","杀法度","法度","g","法律"],["regex-杀浊气.json","杀浊气","浊气","g","气"],["regex-杀深宫.json","杀深宫","深宫","g","王宫"],["regex-杀温养→滋养.json","杀温养→滋养","温养","g","滋养"],["regex-杀游方_云游→流浪.json","杀游方|云游→流浪","游方|云游","g","流浪"],["regex-杀灵茶→花草茶.json","杀灵茶→花草茶","灵茶","g","花草茶"],["regex-杀炼化→转化.json","杀炼化→转化","炼化","g","转化"],["regex-杀煞气_血煞_地煞.json","杀煞气|血煞|地煞","煞气|血煞|地煞","g","邪气"],["regex-杀猎猎作响→哗啦作响.json","杀猎猎作响→哗啦作响","猎猎作响","g","哗啦作响"],["regex-杀玄铁.json","杀玄铁","玄铁","g","黑铁"],["regex-杀玉佩→吊坠.json","杀玉佩→吊坠","玉佩","g","吊坠"],["regex-杀玉简→卷轴.json","杀玉简→卷轴","玉简","g","卷轴"],["regex-杀玉簪→发饰.json","杀玉簪→发饰","玉簪","g","发饰"],["regex-杀琼浆→酒.json","杀琼浆→酒","琼浆(?:玉液)?","g","酒"],["regex-杀瓮声瓮气→声音低沉.json","杀瓮声瓮气→声音低沉","瓮声瓮气","g","声音低沉"],["regex-杀瓷娃娃→玩偶.json","杀瓷娃娃→玩偶","瓷娃娃","g","玩偶"],["regex-杀申时.json","杀申时","(?<![重引五])申时","g","下午3点"],["regex-杀画师_画匠→画家.json","杀画师|画匠→画家","(?<!插|原|漫|动)画师|画匠","g","画家"],["regex-杀病入膏肓→病重.json","杀病入膏肓→病重","病入膏肓","g","病重"],["regex-杀白垩岩_白曜石→岩石.json","杀白垩岩|白曜石→岩石","白垩岩|白曜石","g","岩石"],["regex-杀白石_青石.json","杀白石|青石（不接地名后缀）","(?:白石|青石)(?!(?:[村镇城庄堡寨港湾街路洲岭岛寺塔关山河湖溪谷峰区县市省郡邦国领乡坊巷桥坪岗原林洞泉渊海]|修道院|大?教堂|礼拜堂|[神圣]殿|神[庙龛]|祭坛|魔法?学院|学[院园]|[大小中]学|医院|疗养院|孤儿院|研究[院所]|[公商议]会|市政厅|广场|公园|大道|森林|林地|湿地|沼泽|[草荒高平]原|山地|丘陵|盆地|峡谷|峭壁|矿[坑场脉]|营地|军营|要塞|哨所|驿站|码头|车站|庄园|城堡|宫殿|[王皇]宫|宅邸|[公会旅]馆|酒馆|旅店|博物?馆|图书馆|纪念馆|遗迹))","g","石"],["regex-杀百夫长_千夫长_军汉_军爷_内卫.json","杀百夫长|千夫长|军汉|军爷|内卫","百夫长|千夫长|军汉|军爷|内卫","g","队长"],["regex-杀盘缠.json","杀盘缠","盘缠","g","路费"],["regex-杀看诊→诊治.json","杀看诊→诊治","看诊","g","诊治"],["regex-杀真俊→真好看.json","杀真俊→真好看","真俊","g","真好看"],["regex-杀破晓_拂晓_平旦等→黎明.json","杀拂晓|平旦等→黎明","(?:拂晓|平旦|昧旦|鸡鸣(?![狗寺]))","g","黎明"],["regex-杀祖宗→先祖.json","杀祖宗→先祖","(?<!小|老)祖宗","g","先祖"],["regex-杀神仙.json","杀神仙","神仙","g","神"],["regex-杀神兵.json","杀神兵","神兵","g","魔法武器"],["regex-杀神通.json","杀神通","神通","g","法术"],["regex-杀穿堂风.json","杀穿堂风","穿堂风","g","风"],["regex-杀端的是→真是.json","杀端的是→真是","端的是","g","真是"],["regex-杀符箓_符印_灵符→符文.json","杀符箓|符印|灵符→符文","(?:符箓|符印|灵符)","g","符文"],["regex-杀算盘.json","杀算盘","(?<![小打拨])算盘(?!珠|子|档)","g","账本"],["regex-杀粗茶淡饭→粗陋的饭菜.json","杀粗茶淡饭→粗陋的饭菜","粗茶淡饭","g","粗陋的饭菜"],["regex-杀红石炭.json","杀红石炭","红石炭","g","煤炭"],["regex-杀约莫→大约.json","杀约莫→大约","约莫","g","大约"],["regex-杀经脉_经络_气脉_脉络.json","杀经脉|经络|气脉|脉络","经脉|经络|气脉|(?<!历史|剧情|思想|社会|故事|情节|发展|城市的|山脉的|交通的|水系的|网络的|文化的|城市|交通|水系|网络|文化|山脉|几条|条)脉络","g","魔力通道"],["regex-杀绝色佳人→美女.json","杀绝色佳人→美女","绝色佳人","g","美女"],["regex-杀缘何→为什么.json","杀缘何→为什么","缘何","g","为什么"],["regex-杀翌日.json","杀翌日","翌日","g","第二天"],["regex-杀老字号→老店.json","杀老字号→老店","老字号","g","老店"],["regex-杀老祖宗→先祖.json","杀老祖宗→先祖","老祖宗","g","先祖"],["regex-杀肥肉.json","杀肥肉","肥肉","g","肥羊"],["regex-杀胡同→巷子.json","杀胡同→巷子（不接儿化、不吃死胡同）","(?<!死)胡同(?!儿)","g","巷子"],["regex-杀脆生生→清脆.json","杀脆生生→清脆","脆生生(?:儿)?","g","清脆"],["regex-杀自己的账本→打算.json","杀自己的账本→打算","(?<=自己的|心里的|各人的)(?:算盘|账本)","g","打算"],["regex-杀自称.json","杀自称（含小女子/老夫）","本座|本尊|本王|朕|(?<![个位名那这我奴])小女子(?!我)|(?<![从自打每])小生(?![长活意产计得成病难经存财路])|老夫(?![子人少亲爷妇老])|老身|老子|老奴|老仆|老朽|妾身|奴家|奴婢|咱家|俺|老汉我|(?<![块木土陶锡纸布泥糖面塑瓷铜铁线雕头兵片偶塑料脂璃龊号人制膏牙胶骨玉卑无耻鄙险诈利佞奸贱猥琐的个种])小人(?![偶|书|物|国|儿|得志|作祟|之心|当道|得势|得宠|得逞|嘴脸|行径|伎俩|手段|之辈|之流|鱼|星座])|末将|在下(?![班雨雪棋沉水楼车属坡地单令降滑落跪葬榻午晚场个站秒次位周月日章节行层代页集盘局步巴颌摆腹坠陆房室门窗院馆厂校村镇县市区街巷路桥船机岗田林山台阶梯床狱凡界旬载方面文边游城手马厨药毒刀笔注级达半部段册卷篇]|一[刻秒分时瞬息天年月日周夜班章节次位层站步页盘局代轮幕批版集回季关段篇部卷册期届环招手刀剑杯口眼声场遍趟])|微臣|属下|老头我|小老儿","g","我"],["regex-杀茶不思饭不想→吃不下睡不着.json","杀茶不思饭不想→吃不下睡不着","茶不思饭不想","g","吃不下睡不着"],["regex-杀茶余饭后→饭后闲谈.json","杀茶余饭后→饭后闲谈","茶余饭后","g","饭后闲谈"],["regex-杀茶几→矮桌.json","杀茶几→矮桌","茶几","g","矮桌"],["regex-杀茶博士等→侍者.json","杀茶博士|茶房|茶童等→侍者","茶博士|茶房|茶役|茶童|茶僮|茶厮","g","侍者"],["regex-杀茶宴_奉茶等→咖啡.json","杀茶宴|茶席|茶会→咖啡宴等","茶宴|茶席","g","宴席"],["regex-杀茶水→茶.json","杀茶水→茶","茶水","g","茶"],["regex-杀茶水等→咖啡.json","杀乌龙茶|普洱茶等→红茶","(?:乌龙茶|普洱茶|雨前龙井|龙井茶|(?<![市村镇路街])龙井(?![市村镇路街县区站])|碧螺春|大红袍|功夫茶|铁观音)","g","红茶"],["regex-杀茶点_茶食→甜点.json","杀茶点|茶食→甜点","茶食","g","甜点"],["regex-杀茶盏_茶盅_茶碗→杯子.json","杀茶盏|茶盅|茶碗→杯子","茶[盏盅碗]","g","杯子"],["regex-杀茶经→咖啡典籍.json","杀茶经→咖啡典籍","茶经","g","咖啡典籍"],["regex-杀茶艺_茶道→咖啡冲煮.json","杀茶艺|茶道→咖啡冲煮","茶艺|茶道","g","咖啡冲煮"],["regex-杀茶话→闲聊.json","杀茶话→闲聊","茶话(?!会)","g","闲聊"],["regex-杀茶话会→咖啡聚会.json","杀茶话会→咖啡聚会","茶话会","g","茶会"],["regex-杀茶钱等→咖啡钱.json","杀茶钱|茶资|茶费→咖啡钱","茶钱|茶资|茶费","g","饮品费"],["regex-杀茶餐厅→咖啡餐馆.json","杀茶餐厅→咖啡餐馆","茶餐厅","g","咖啡餐馆"],["regex-杀茶饭不思→粒米未进.json","杀茶饭不思→粒米未进","茶饭不思","g","粒米未进"],["regex-杀茶馆→咖啡店.json","杀茶馆|茶楼|茶肆等→咖啡店","(?<!奶|果|红|绿|花|冰|乌龙|普洱|龙井)(?:茶馆|茶楼|茶社|茶肆|茶寮|茶棚|茶坊|茶座|茶铺)(?:儿)?","g","咖啡店"],["regex-杀茶马古道→咖啡商道.json","杀茶马古道→咖啡商道","茶马古道","g","古老商道"],["regex-杀药师→草药师.json","杀药师→草药师","(?<!执业|临床|注册|医院的|门诊的|药房的|窗口的)(?<![草中魔炼毒])药师(?!佛|寺|琉|如|经|殿|坛|塔|丸|法|资格|执照)","g","草药师"],["regex-杀药杵→研杵.json","杀药杵→研杵","药杵","g","研杵"],["regex-杀药鼎→炼金炉.json","杀药鼎→炼金炉","药鼎","g","炼金炉"],["regex-杀莫要.json","杀莫要","莫要","g","不要"],["regex-杀营生.json","杀营生","营生","g","生意"],["regex-杀街坊_街坊邻居.json","杀街坊|街坊邻居","街坊(?:邻居)?","g","邻居"],["regex-杀衙门_大理寺_刑部_巡缉司.json","杀衙门|大理寺|刑部|巡缉司","衙门|大理寺|刑部|巡缉司","g","裁判所"],["regex-杀衣裳→衣服.json","杀衣裳→衣服","衣裳","g","衣服"],["regex-杀补遗.json","杀补遗","补遗","g","通知"],["regex-杀规费.json","杀规费","规费","g","费用"],["regex-杀请了（不接解_结_断）.json","杀请了（句末问候语）","(?<=^|[。，！？；：、“”「」『』…\\n])请了(?=[。，！？；：、“”「」『』…\\n]|$)","g","您好"],["regex-杀请安（不接静_排_心_装_检）.json","杀请安（不接静/排/心/装/检/全/顿/抚等）","请安(?![静排心装检全顿抚慰放置息睡歇眠葬保家居身神详分宁适稳泰妥然])","g","问好"],["regex-杀诺→明白.json","杀诺→明白","(?<=^|[。，！？；：、“”「」『』…\\s])诺(?=[。，！？；：、\\s]|$)","g","明白"],["regex-杀调遣.json","杀调遣","调遣","g","派遣"],["regex-杀负手而立→背手站着.json","杀负手而立→背手站着","负手而立","g","背手站着"],["regex-杀账房→会计.json","杀账房|会计","账房(?![里中内间])","g","会计"],["regex-杀账房（房间）→账务室.json","杀账房（房间）|账务室","账房(?=[里中内间])","g","账务室"],["regex-杀货栈.json","杀货栈","货栈","g","仓库"],["regex-杀贵妃榻→躺椅.json","杀贵妃榻→躺椅","贵妃榻","g","躺椅"],["regex-杀躬身_抱拳.json","杀躬身|抱拳","躬身(?!行)|抱拳","g","行礼"],["regex-杀辕门→营门.json","杀辕门→营门","辕门","g","营门"],["regex-杀通缉文书.json","杀通缉文书","通缉文书","g","悬赏令"],["regex-杀道侣→伴侣.json","杀道侣→伴侣","道侣","g","伴侣"],["regex-杀酉时.json","杀酉时","酉时","g","下午5点"],["regex-杀酒楼→餐厅.json","杀酒楼→餐厅","酒楼","g","餐厅"],["regex-杀金票→金券.json","杀金票→金券","金票(?!据)","g","金券"],["regex-杀银号→银行.json","杀银号→银行","银号(?!角)","g","银行"],["regex-杀铺子.json","杀铺子","(铺子)","g","店铺"],["regex-杀镇纸.json","杀镇纸","镇纸","g","墨水瓶"],["regex-杀长戟.json","杀长戟","长戟","g","长矛"],["regex-杀门第.json","杀门第","门第","g","身份"],["regex-杀门道→情况.json","杀门道→情况","(?<!有)门道(?![很太窄宽])","g","情况"],["regex-杀闭关→闭门研习.json","杀闭关→闭门研习","(?<![关紧封启开])闭关(?!(?:锁国|自守|政策|排外|绝市|口|卡|隘|键|注|联|系|于|门|修炼|修行|潜修|静修|苦修|冥想|研究|研习|钻研|学习|创作|写作|筹备|思考|沉淀|休养|疗伤|养伤|突破|冲刺|攻坚|备考|备战|炼金|炼药|研制|调配|打磨|赶工|潜心|苦心|专心|专注|埋头|静心|不出|谢客))","g","闭门研习"],["regex-杀闭关（接动词）→闭门.json","杀闭关（接动词）→闭门","(?<![关紧封启开])闭关(?=(?:修炼|修行|潜修|静修|苦修|冥想|研究|研习|钻研|学习|创作|写作|筹备|思考|沉淀|休养|疗伤|养伤|突破|冲刺|攻坚|备考|备战|炼金|炼药|研制|调配|打磨|赶工|潜心|苦心|专心|专注|埋头|静心|不出|谢客))","g","闭门"],["regex-杀阵法_阵眼.json","杀阵法|阵眼","阵法|阵眼","g","法阵"],["regex-杀障眼法→幻象.json","杀障眼法→幻象","障眼法","g","幻象"],["regex-杀雕花→雕纹.json","杀雕花→雕纹","(?<![果蔬萝卜菜瓜糖冰霜油木石砖竹牙])雕花(?!纹)","g","雕纹"],["regex-杀面如土色.json","杀面如土色","面如土色","g","神情惊恐"],["regex-杀颔首→点头.json","杀颔首→点头","颔首","g","点头"],["regex-杀驿亭→旅店.json","杀驿亭→旅店","驿亭","g","旅店"],["regex-杀驿卒→士兵.json","杀驿卒→士兵","驿卒","g","士兵"],["regex-杀髓→空.json","杀髓→空","(?<![骨脑脊牙精神真吸入浃])髓(?!质|鞘|腔)","g",""],["regex-杀魂火.json","杀魂火","魂火","g","灵魂之火"],["regex-杀鹞子翻身→空中翻身.json","杀鹞子翻身→空中翻身","鹞子翻身","g","空中翻身"],["regex-杀黄铜_青铜.json","杀黄铜|青铜","黄铜|青铜","g","金属"],["regex-杀龙椅.json","杀龙椅","龙椅","g","王座"],["regex-杀龙袍.json","杀龙袍","龙袍","g","王袍"],["regex-滚你妈的太师椅 (1).json","滚你妈的太师椅","太师椅(?!般的)","g","椅子"],["regex-滚你妈的官道.json","滚你妈的官道","(官道)","g","公共道路"],["regex-滚你妈的御膳.json","滚你妈的御膳","御膳(?!房)","g","大餐"],["regex-滚你妈的毛笔.json","滚你妈的毛笔","(?<!羽)毛笔","g","笔"],["regex-滚你妈的灵性.json","滚你妈的灵性","(?<!很有)灵性","g",""],["regex-滚你妈的生机勃勃.json","滚你妈的生机勃勃","(生机勃勃|生机盎然|生机勃发|生机蓬勃)","g","充满生命力"],["regex-滚你妈的老爷.json","滚你妈的老爷","老爷(?!爷|车|子|们|庙|家)","g","先生"],["regex-滚你妈的赏钱.json","滚你妈的赏钱","(赏钱)","g","报酬"],["regex-滚你妈的零嘴.json","滚你妈的零嘴","(零嘴)","g","零食"],["regex-演武场滚.json","演武场滚","(演武场)","g","训练场"],["regex-烛火已尽，神识回归本我.json","烛火已尽，神识回归本我","(神识|识海|神魂)","g","意识"],["regex-王慕霸把你那器灵脚本关了吧，没意思.json","王慕霸把你那器灵脚本关了吧，没意思","器灵(?![敏活魂感光巧性度])","g","物灵"],["regex-生机滚.json","生机滚","生机(?!勃勃|盎然|勃发|蓬勃)","g","生命力"],["regex-登极握爪.json","登极握爪","(登徒子)","g","色狼"],["regex-罡风滚犊子.json","罡风滚犊子","罡风","g","狂风"],["regex-老爷子也滚.json","老爷子也滚","老爷子","g","老先生"],["regex-膏药滚犊子 (1).json","膏药滚犊子","(?<!牙|石|狗皮|病入)膏药|药膏|(?<![牙石狗皮病入虾蟹螺梨杷苓胶蜂唇眼糖])膏(?!腴|蟹|肓)","g","药剂"],["regex-这里不信机缘巧合.json","这里不信机缘巧合","机缘(?!巧合)","g","机会"],["regex-这里不招阴阳师.json","这里不招阴阳师","阴阳(?!怪气|相隔|两隔)","g","元素"],["regex-这里更不招无常鬼.json","这里更不招无常鬼","(阴阳两隔|阴阳相隔)","g","彼此不能再相见"],["regex-道友你牛魔酬宾.json","道友你牛魔酬宾","(道友)","g","朋友"],["regex-铜板滚犊子！这里不是ic2！.json","铜板滚犊子！这里不是IC2！→钱币","(?<!青)(?:铜板|铜子儿|铜子|铜角子)(?:[ \\t\\u3000、]*(?:和|与|及)?[ \\t\\u3000、]*(?:铜板|铜子儿|铜子|铜角子))*|(?<![这那每几])个钱(?!币)|(?<![赚省花攒存耽误这些那点])大钱(?!包|袋|夹|币|主要|都|还|倒)|(?<![赚省花攒存耽误这些那点])小钱(?!包|袋|夹|币|主要|都|还|倒)","g","钱币"],["regex-镇场子滚.json","镇场子滚","(镇场子)","g","维持秩序"],["regex-阅你牛魔酬宾.json","阅你牛魔酬宾","(“阅”字)","g","圈"]];

export const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  builtinEnabled: true,
  customEnabled: true,
  protectCodeAndTags: true,
  skipThinkBlock: false,
  handleSwipe: true,
  showToast: true,
  sanitizeVariables: false,
  sanitizeChatVariables: false,
  whitelist: [],
  excludeBlocks: [],
  excludeVarKeys: [],
  disabledRules: [],
  ruleOverrides: {},
  ruleHistory: {},
  customRules: []
});

const BUILTIN_THINK_TAGS = [
  'think',
  'thinking',
  'thought',
  'thoughts',
  'reasoning',
  'reflection',
  'cot',
  'scratchpad',
  '思考',
  '思维链'
];

const STORAGE_KEY = 'anti_archaic_helper_config_v1';
const STORAGE_CORRUPT_BACKUP_KEY = 'anti_archaic_helper_config_v1_corrupt_backup';
const UPDATE_CACHE_KEY = 'anti_archaic_helper_update_cache_v4';
const CDN_HOST_CACHE_KEY = 'anti_archaic_helper_cdn_host_v1';
const SESSION_STATE_KEY = 'anti_archaic_helper_session_v1';
const JSDELIVR_CDN_HOSTS = [
  'gcore.jsdelivr.net',
  'testingcf.jsdelivr.net',
  'fastly.jsdelivr.net',
  'cdn.jsdelivr.net'
];
const SESSION_HANDOFF_KEY = '__ANTI_ARCHAIC_HELPER_SESSION__';
const UPDATE_CACHE_TTL_MS = 5 * 60 * 1000;
const BUTTON_NAME = '古法杀古风';
const PANEL_ID = 'anti-archaic-helper-modal';
const GLOBAL_KEY = '__ANTI_ARCHAIC_HELPER__';
const WRAPPER_SCRIPT_ID = '8b2f6c1e-4a7d-4e92-9f31-5a6c8e1d4b09';
const MAX_RULE_HISTORY = 20;
const MAX_HISTORY_RECORDS = 1;
const MAX_FLOOR_CACHE = 6;

const COMPILED_RULES = RAW_RULES.map(([file, name, source, flags, replaceString]) => ({
  file,
  name,
  source,
  flags,
  findRegex: `/${source}/${flags}`,
  replaceString,
  re: new RegExp(source, flags)
}));

const BUILTIN_MAP = new Map(COMPILED_RULES.map(r => [r.name, r]));
const BUILTIN_BY_FILE = new Map(COMPILED_RULES.map(r => [r.file, r]));
const REGEX_CACHE = new Map();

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

function makeRuleId(seed = '') {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `cr_${Date.now().toString(36)}_${rnd}${seed ? '_' + String(seed).slice(0, 6) : ''}`;
}

/**
 * 解析并校验正则输入（支持 /pattern/flags 或纯表达式/字面量）。
 */
export function parseRulePattern(rawFind, isRegex = true) {
  const raw = String(rawFind ?? '').trim();
  if (!raw) return { ok: false, error: '匹配表达式不能为空' };

  let source = '';
  let flags = 'g';
  const looksLikeLiteral = raw.startsWith('/') && raw.lastIndexOf('/') > 0;

  if (isRegex || looksLikeLiteral) {
    if (looksLikeLiteral) {
      const lastSlash = raw.lastIndexOf('/');
      source = raw.slice(1, lastSlash);
      const rawFlags = raw.slice(lastSlash + 1);
      if (rawFlags && rawFlags.includes('y')) {
        return { ok: false, error: '不支持 y（粘连）正则标志，请改用 g 或 i 等标志' };
      }
      if (rawFlags && !/^[gimsudv]+$/.test(rawFlags)) {
        return { ok: false, error: `非法正则标志: ${rawFlags}` };
      }
      flags = rawFlags.includes('g') ? rawFlags : rawFlags + 'g';
    } else {
      source = raw;
      flags = 'g';
    }
  } else {
    source = escapeRegExp(raw);
    flags = 'g';
  }

  if (!source) return { ok: false, error: '正则内容不能为空' };

  const cacheKey = `${source}\0${flags}`;
  let re = REGEX_CACHE.get(cacheKey);
  if (!re) {
    try {
      re = new RegExp(source, flags);
    } catch (e) {
      return { ok: false, error: `正则语法错误: ${e.message}` };
    }
    if (re.test('')) {
      return { ok: false, error: '正则不能匹配空字符串' };
    }
    if (REGEX_CACHE.size > 500) REGEX_CACHE.clear();
    REGEX_CACHE.set(cacheKey, re);
  }

  return {
    ok: true,
    re,
    source,
    flags,
    normalizedRegex: `/${source}/${flags}`
  };
}

function normalizeCustomRule(raw, fallbackIdx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const find = String(raw.find ?? raw.findRegex ?? '').trim();
  if (!find) return null;
  const replace = typeof raw.replace === 'string'
    ? raw.replace
    : typeof raw.replaceString === 'string'
      ? raw.replaceString
      : '';
  const looksLikeLiteral = find.startsWith('/') && find.lastIndexOf('/') > 0;
  const isRegex = raw.isRegex !== undefined ? Boolean(raw.isRegex) : looksLikeLiteral;
  const parsed = parseRulePattern(find, isRegex);
  if (!parsed.ok) return null;
  const rawName = String(raw.name ?? raw.scriptName ?? '').trim();
  const autoName = `${find.slice(0, 18)}→${replace === '' ? '空' : replace.slice(0, 12)}`;
  return {
    id: String(raw.id || makeRuleId(fallbackIdx)),
    name: rawName || autoName,
    find,
    replace,
    isRegex,
    enabled: raw.enabled !== false && raw.disabled !== true
  };
}

/**
 * 按关键词与状态筛选自定义规则列表（匹配规则名、匹配词/正则或替换词）。
 */
export function filterCustomRules(customRules, searchQuery = '', filterMode = 'all') {
  const list = Array.isArray(customRules) ? customRules : [];
  const kw = String(searchQuery ?? '').trim().toLowerCase();
  const mode = typeof filterMode === 'string' ? filterMode : 'all';
  return list.filter(r => {
    if (!r || typeof r !== 'object') return false;
    const isEnabled = r.enabled !== false && r.disabled !== true;
    const isRegex = Boolean(r.isRegex);
    if (mode === 'enabled' && !isEnabled) return false;
    if (mode === 'disabled' && isEnabled) return false;
    if (mode === 'regex' && !isRegex) return false;
    if (mode === 'literal' && isRegex) return false;
    if (!kw) return true;
    const name = String(r.name ?? '').toLowerCase();
    const find = String(r.find ?? r.findRegex ?? '').toLowerCase();
    const replace = String(r.replace ?? r.replaceString ?? '').toLowerCase();
    return name.includes(kw) || find.includes(kw) || replace.includes(kw);
  });
}

/**
 * 通用两步防误触控制器（用于高危/不可逆删除与覆盖操作）。
 * 同一按钮在超时窗口内二次点击才执行确认；若 DOM 重绘更换了按钮节点或调用 disarm，会自动撤防避免误确认。
 */
export function createTwoStepController({ delayMs = 3500, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  const armedMap = new Map();

  const disarm = key => {
    const entry = armedMap.get(key);
    if (!entry) return false;
    clearTimer(entry.timer);
    armedMap.delete(key);
    if (typeof entry.restore === 'function') {
      entry.restore();
    } else if (entry.btn && entry.btn.isConnected) {
      entry.btn.classList.remove('arming');
    }
    return true;
  };

  const arm = (key, btn, defaultText, armedText, onConfirm, opts = {}) => {
    const existing = armedMap.get(key);
    if (existing && existing.btn === btn && btn.isConnected) {
      clearTimer(existing.timer);
      armedMap.delete(key);
      if (typeof existing.restore === 'function') {
        existing.restore();
      } else {
        btn.classList.remove('arming');
      }
      onConfirm();
      return 'confirmed';
    }
    if (existing) {
      clearTimer(existing.timer);
      armedMap.delete(key);
      if (typeof existing.restore === 'function') existing.restore();
    }
    const parentEl = opts.armParentSelector ? btn.closest?.(opts.armParentSelector) : null;
    const restore = () => {
      if (btn && btn.isConnected) {
        btn.textContent = defaultText;
        btn.classList.remove('arming');
        if (typeof opts.defaultTitle === 'string') btn.setAttribute('title', opts.defaultTitle);
      }
      if (parentEl && parentEl.isConnected) {
        parentEl.classList.remove('arming');
      }
    };
    btn.textContent = armedText;
    btn.classList.add('arming');
    if (typeof opts.armedTitle === 'string') btn.setAttribute('title', opts.armedTitle);
    if (parentEl) parentEl.classList.add('arming');
    const timer = setTimer(() => {
      armedMap.delete(key);
      restore();
    }, delayMs);
    armedMap.set(key, { timer, btn, restore });
    return 'armed';
  };

  const clearAll = () => {
    const entries = [...armedMap.values()];
    armedMap.clear();
    for (const entry of entries) {
      clearTimer(entry.timer);
      if (typeof entry.restore === 'function') {
        entry.restore();
      } else if (entry.btn && entry.btn.isConnected) {
        entry.btn.classList.remove('arming');
      }
    }
  };

  const isArmed = key => armedMap.has(key);

  return { arm, disarm, clearAll, isArmed };
}

function normalizeRuleOverrides(rawOverrides) {
  const out = {};
  if (!rawOverrides || typeof rawOverrides !== 'object' || Array.isArray(rawOverrides)) return out;
  for (const [name, ov] of Object.entries(rawOverrides)) {
    if (!ov || typeof ov !== 'object' || Array.isArray(ov)) continue;
    const base = BUILTIN_MAP.get(name);
    if (base) {
      const findRegex = typeof ov.findRegex === 'string' && ov.findRegex.trim() ? ov.findRegex.trim() : base.findRegex;
      const replaceString = typeof ov.replaceString === 'string' ? ov.replaceString : base.replaceString;
      const parsed = parseRulePattern(findRegex, true);
      if (!parsed.ok) continue;
      if (parsed.normalizedRegex === base.findRegex && replaceString === base.replaceString) continue;
      out[name] = {
        findRegex: parsed.normalizedRegex,
        replaceString
      };
    } else {
      // 跨版本透传未知内置规则改写，避免旧版脚本运行或保存时洗掉新版规则记录
      if (typeof ov.findRegex !== 'string' || !ov.findRegex.trim() || typeof ov.replaceString !== 'string') continue;
      const parsed = parseRulePattern(ov.findRegex.trim(), true);
      if (!parsed.ok) continue;
      out[name] = {
        findRegex: parsed.normalizedRegex,
        replaceString: ov.replaceString
      };
    }
  }
  return out;
}

function normalizeRuleHistory(rawHistory) {
  const out = {};
  if (!rawHistory || typeof rawHistory !== 'object' || Array.isArray(rawHistory)) return out;
  for (const [name, list] of Object.entries(rawHistory)) {
    if (!Array.isArray(list)) continue;
    const clean = [];
    for (const entry of list) {
      if (!entry || typeof entry !== 'object') continue;
      if (typeof entry.findRegex !== 'string' || typeof entry.replaceString !== 'string') continue;
      const parsed = parseRulePattern(entry.findRegex, true);
      if (!parsed.ok) continue;
      clean.push({
        findRegex: parsed.normalizedRegex,
        replaceString: entry.replaceString,
        savedAt: typeof entry.savedAt === 'string' ? entry.savedAt : new Date().toISOString(),
        note: typeof entry.note === 'string' ? entry.note : ''
      });
      if (clean.length >= MAX_RULE_HISTORY) break;
    }
    if (clean.length > 0) out[name] = clean;
  }
  return out;
}

function normalizeExcludeBlockEntry(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (s.startsWith('/') && s.lastIndexOf('/') > 0) {
    const parsed = parseRulePattern(s, true);
    return parsed.ok ? parsed.normalizedRegex : null;
  }
  // 兼容用户直接输入 <tag> / </tag> / <tag>...</tag>，统一提取干净标签名
  const tagWrap = /^<\/?\s*([^\s<>\/"'=]+)(?:\s[^>]*)?\/?>/.exec(s);
  const tagName = (tagWrap ? tagWrap[1] : s).trim();
  if (!tagName || /[\s<>\/"'=]/.test(tagName)) return null;
  return tagName;
}

export function normalizeConfig(input) {
  const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const toStrArray = val =>
    Array.isArray(val)
      ? Array.from(new Set(val.map(s => String(s ?? '').trim()).filter(Boolean)))
      : [];
  const excludeBlocks = Array.isArray(src.excludeBlocks)
    ? Array.from(new Set(src.excludeBlocks.map(normalizeExcludeBlockEntry).filter(Boolean)))
    : [];
  const excludeVarKeys = toStrArray(src.excludeVarKeys);

  const disabledRules = toStrArray(src.disabledRules);
  const ruleOverrides = normalizeRuleOverrides(src.ruleOverrides);
  const ruleHistory = normalizeRuleHistory(src.ruleHistory);
  const seenCustomIds = new Set();
  const customRules = [];
  if (Array.isArray(src.customRules)) {
    src.customRules.forEach((item, idx) => {
      const norm = normalizeCustomRule(item, idx);
      if (!norm) return;
      while (seenCustomIds.has(norm.id)) norm.id = makeRuleId(idx);
      seenCustomIds.add(norm.id);
      customRules.push(norm);
    });
  }

  return {
    enabled: src.enabled !== false,
    builtinEnabled: src.builtinEnabled !== false,
    customEnabled: src.customEnabled !== false,
    protectCodeAndTags: src.protectCodeAndTags !== false,
    skipThinkBlock: Boolean(src.skipThinkBlock),
    handleSwipe: src.handleSwipe !== false,
    showToast: src.showToast !== false,
    sanitizeVariables: Boolean(src.sanitizeVariables),
    sanitizeChatVariables: Boolean(src.sanitizeChatVariables),
    whitelist: toStrArray(src.whitelist),
    excludeBlocks,
    excludeVarKeys,
    disabledRules,
    ruleOverrides,
    ruleHistory,
    customRules
  };
}

/**
 * 修改内置规则并自动把旧版本压入单条规则历史栈。
 */
export function applyBuiltinOverrideWithHistory(currentConfig, ruleName, nextFindRegex, nextReplaceString, note = '手动修改') {
  const cfg = normalizeConfig(currentConfig);
  const base = BUILTIN_MAP.get(ruleName);
  if (!base) throw new Error(`未找到内置规则: ${ruleName}`);
  const parsed = parseRulePattern(nextFindRegex, true);
  if (!parsed.ok) throw new Error(parsed.error);

  const prevOv = cfg.ruleOverrides[ruleName];
  const prevState = prevOv
    ? { findRegex: prevOv.findRegex, replaceString: prevOv.replaceString }
    : { findRegex: base.findRegex, replaceString: base.replaceString };

  const nextState = {
    findRegex: parsed.normalizedRegex,
    replaceString: typeof nextReplaceString === 'string' ? nextReplaceString : base.replaceString
  };

  if (prevState.findRegex === nextState.findRegex && prevState.replaceString === nextState.replaceString) {
    return cfg;
  }

  const nextHistory = { ...cfg.ruleHistory };
  const list = [...(nextHistory[ruleName] || [])];
  list.unshift({
    findRegex: prevState.findRegex,
    replaceString: prevState.replaceString,
    savedAt: new Date().toISOString(),
    note
  });
  if (list.length > MAX_RULE_HISTORY) list.length = MAX_RULE_HISTORY;
  nextHistory[ruleName] = list;

  const nextOverrides = { ...cfg.ruleOverrides };
  if (nextState.findRegex === base.findRegex && nextState.replaceString === base.replaceString) {
    delete nextOverrides[ruleName];
  } else {
    nextOverrides[ruleName] = nextState;
  }

  return normalizeConfig({
    ...cfg,
    ruleOverrides: nextOverrides,
    ruleHistory: nextHistory
  });
}

/**
 * 将某条内置规则还原为默认出厂版本（当前修改先压入历史栈防后悔）。
 */
export function restoreBuiltinWithHistory(currentConfig, ruleName) {
  const cfg = normalizeConfig(currentConfig);
  const base = BUILTIN_MAP.get(ruleName);
  if (!base) throw new Error(`未找到内置规则: ${ruleName}`);
  return applyBuiltinOverrideWithHistory(cfg, ruleName, base.findRegex, base.replaceString, '还原默认前备份');
}

/**
 * 将某条内置规则回退到指定索引的历史版本（当前版本先压入历史栈防后悔）。
 */
export function revertBuiltinToHistory(currentConfig, ruleName, historyIndex) {
  const cfg = normalizeConfig(currentConfig);
  const list = cfg.ruleHistory[ruleName] || [];
  const target = list[historyIndex];
  if (!target) throw new Error('无效的历史记录索引');
  return applyBuiltinOverrideWithHistory(
    cfg,
    ruleName,
    target.findRegex,
    target.replaceString,
    `回退历史前备份`
  );
}

/**
 * 导出当前配置为可分享 JSON 对象。
 */
export function exportConfigData(userConfig) {
  const cfg = normalizeConfig(userConfig);
  return {
    schema: CONFIG_SCHEMA,
    exportedAt: new Date().toISOString(),
    scriptVersion: SCRIPT_VERSION,
    ruleCount: RULE_COUNT,
    config: cfg
  };
}

function parseIncomingPayload(rawInput) {
  let parsedObj;
  if (typeof rawInput === 'string') {
    const trimmed = rawInput.replace(/^\uFEFF/, '').trim();
    if (!trimmed) throw new Error('导入内容为空');
    try {
      parsedObj = JSON.parse(trimmed);
    } catch (e) {
      throw new Error(`JSON 解析失败: ${e.message}`);
    }
  } else {
    parsedObj = rawInput;
  }

  if (!parsedObj || typeof parsedObj !== 'object' || Array.isArray(parsedObj)) {
    throw new Error('导入内容必须是 JSON 对象');
  }

  if (parsedObj.schema === CONFIG_SCHEMA && parsedObj.config && typeof parsedObj.config === 'object') {
    return { sourceKind: 'helper-config', incomingPartial: parsedObj.config };
  }

  if (parsedObj.schema === 'anti-archaic-patch-v1') {
    const disabledRules = [];
    const ruleOverrides = {};
    const customRules = [];

    const ovMap = parsedObj.overrides && typeof parsedObj.overrides === 'object' ? parsedObj.overrides : {};
    for (const [file, ov] of Object.entries(ovMap)) {
      if (!ov || typeof ov !== 'object') continue;
      const byFile = BUILTIN_BY_FILE.get(file);
      const name = byFile ? byFile.name : String(ov.scriptName || file.replace(/^regex-/, '').replace(/\.json$/, ''));
      if (!BUILTIN_MAP.has(name)) continue;
      if (ov.disabledLocally) disabledRules.push(name);
      if (ov.current && typeof ov.current === 'object') {
        ruleOverrides[name] = {
          findRegex: ov.current.findRegex,
          replaceString: ov.current.replaceString
        };
      }
    }

    const crMap = parsedObj.customRules && typeof parsedObj.customRules === 'object' ? parsedObj.customRules : {};
    for (const [file, cr] of Object.entries(crMap)) {
      if (!cr || typeof cr !== 'object') continue;
      const norm = normalizeCustomRule({
        id: cr.id || makeRuleId(file),
        name: cr.scriptName || file.replace(/^regex-/, '').replace(/\.json$/, ''),
        find: cr.findRegex,
        replace: cr.replaceString,
        isRegex: true,
        enabled: !cr.disabled
      });
      if (norm) customRules.push(norm);
    }

    return { sourceKind: 'studio-patch', incomingPartial: { disabledRules, ruleOverrides, customRules } };
  }

  if (
    'whitelist' in parsedObj ||
    'excludeBlocks' in parsedObj ||
    'excludeVarKeys' in parsedObj ||
    'disabledRules' in parsedObj ||
    'ruleOverrides' in parsedObj ||
    'ruleHistory' in parsedObj ||
    'customRules' in parsedObj ||
    'enabled' in parsedObj ||
    'builtinEnabled' in parsedObj ||
    'customEnabled' in parsedObj ||
    'protectCodeAndTags' in parsedObj ||
    'skipThinkBlock' in parsedObj ||
    'handleSwipe' in parsedObj ||
    'showToast' in parsedObj ||
    'sanitizeVariables' in parsedObj ||
    'sanitizeChatVariables' in parsedObj
  ) {
    return { sourceKind: 'helper-config', incomingPartial: parsedObj };
  }

  throw new Error('无法识别的配置文件格式（需要古法杀古风配置 JSON 或工作台分享补丁）');
}

/**
 * 导入前差异预览：列出新增/覆盖/冲突项，不修改当前配置。
 */
function splitTopLevelPipe(expr) {
  const parts = [];
  let cur = '';
  let depth = 0;
  let inClass = false;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '\\' && i + 1 < expr.length) {
      cur += ch + expr[i + 1];
      i++;
      continue;
    }
    if (ch === '[' && !inClass) {
      inClass = true;
      cur += ch;
      continue;
    }
    if (ch === ']' && inClass) {
      inClass = false;
      cur += ch;
      continue;
    }
    if (!inClass) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === '|' && depth === 0) {
        parts.push(cur);
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  parts.push(cur);
  return parts;
}

function expandSimpleExpr(raw, maxItems = 12) {
  const s = String(raw || '');
  if (!s) return { items: [], complex: false };
  const branches = splitTopLevelPipe(s);
  const out = [];
  let complex = false;

  const expandSeq = str => {
    let acc = [''];
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      let units = null;
      if (ch === '\\' && i + 1 < str.length) {
        const nxt = str[i + 1];
        if (/[dDsSwWbBpPk0-9]/.test(nxt)) {
          complex = true;
          return [];
        }
        units = [nxt];
        i++;
      } else if (ch === '[') {
        let j = i + 1;
        let cls = '';
        while (j < str.length && str[j] !== ']') {
          if (str[j] === '\\' && j + 1 < str.length) {
            cls += str[j + 1];
            j += 2;
          } else {
            cls += str[j];
            j++;
          }
        }
        if (j >= str.length || cls.startsWith('^') || cls.includes('-') || !cls) {
          complex = true;
          return [];
        }
        units = [...cls];
        i = j;
      } else if (ch === '(') {
        let depth = 1;
        let j = i + 1;
        let inCls = false;
        while (j < str.length && depth > 0) {
          if (str[j] === '\\') {
            j += 2;
            continue;
          }
          if (str[j] === '[' && !inCls) inCls = true;
          else if (str[j] === ']' && inCls) inCls = false;
          else if (!inCls) {
            if (str[j] === '(') depth++;
            else if (str[j] === ')') depth--;
          }
          j++;
        }
        if (depth !== 0) {
          complex = true;
          return [];
        }
        let inner = str.slice(i + 1, j - 1);
        if (inner.startsWith('?:')) inner = inner.slice(2);
        else if (inner.startsWith('?')) {
          complex = true;
          return [];
        }
        const sub = expandSimpleExpr(inner, maxItems);
        if (sub.complex || sub.items.length === 0) {
          complex = true;
          return [];
        }
        units = sub.items;
        i = j - 1;
      } else if (/[*+{}.^$]/.test(ch)) {
        complex = true;
        return [];
      } else {
        units = [ch];
      }

      const optional = i + 1 < str.length && str[i + 1] === '?';
      if (optional) i++;

      const nextAcc = [];
      for (const prefix of acc) {
        if (optional) nextAcc.push(prefix);
        for (const u of units) {
          nextAcc.push(prefix + u);
          if (nextAcc.length > maxItems) {
            complex = true;
            return [];
          }
        }
      }
      acc = nextAcc;
    }
    return acc;
  };

  for (const br of branches) {
    const expanded = expandSeq(br);
    if (complex) return { items: [], complex: true };
    for (const item of expanded) {
      if (item && !out.includes(item)) out.push(item);
      if (out.length > maxItems) return { items: out.slice(0, maxItems), complex: true };
    }
  }
  return { items: out, complex };
}

function parseHumanRuleInfo(findRaw, replaceRaw = '', isRegex = true) {
  const replaceStr = typeof replaceRaw === 'string' ? replaceRaw : '';
  if (!isRegex) {
    const literal = String(findRaw || '');
    return {
      cores: literal ? [literal] : [],
      exemptions: [],
      negBehind: [],
      negAhead: [],
      replaceString: replaceStr,
      complex: false
    };
  }

  let source = String(findRaw || '').trim();
  if (source.startsWith('/') && source.lastIndexOf('/') > 0) {
    source = source.slice(1, source.lastIndexOf('/'));
  }

  const branches = splitTopLevelPipe(source);
  const allCores = [];
  const allExemptions = [];
  const allNegBehind = [];
  const allNegAhead = [];
  let hasComplex = false;

  const pushUnique = (arr, vals) => {
    for (const v of vals) {
      if (v && !arr.includes(v)) arr.push(v);
    }
  };

  for (const br of branches) {
    const negBehind = [];
    const negAhead = [];
    const posBehind = [];
    const posAhead = [];
    let coreBuf = '';
    let i = 0;

    while (i < br.length) {
      if (br[i] === '\\' && i + 1 < br.length) {
        coreBuf += br[i] + br[i + 1];
        i += 2;
        continue;
      }
      if (br[i] === '(' && br[i + 1] === '?') {
        const tag = br.slice(i, i + 4);
        const tag3 = br.slice(i, i + 3);
        let kind = '';
        let offset = 0;
        if (tag === '(?<!') {
          kind = 'negBehind';
          offset = 4;
        } else if (tag === '(?<=') {
          kind = 'posBehind';
          offset = 4;
        } else if (tag3 === '(?!') {
          kind = 'negAhead';
          offset = 3;
        } else if (tag3 === '(?=') {
          kind = 'posAhead';
          offset = 3;
        }
        if (kind) {
          let depth = 1;
          let j = i + offset;
          let inCls = false;
          while (j < br.length && depth > 0) {
            if (br[j] === '\\') {
              j += 2;
              continue;
            }
            if (br[j] === '[' && !inCls) inCls = true;
            else if (br[j] === ']' && inCls) inCls = false;
            else if (!inCls) {
              if (br[j] === '(') depth++;
              else if (br[j] === ')') depth--;
            }
            j++;
          }
          if (depth === 0) {
            const inner = br.slice(i + offset, j - 1);
            const exp = expandSimpleExpr(inner, 10);
            if (exp.complex || exp.items.length === 0) {
              hasComplex = true;
            } else {
              if (kind === 'negBehind') pushUnique(negBehind, exp.items);
              else if (kind === 'negAhead') pushUnique(negAhead, exp.items);
              else if (kind === 'posBehind') pushUnique(posBehind, exp.items);
              else if (kind === 'posAhead') pushUnique(posAhead, exp.items);
            }
            i = j;
            continue;
          }
        }
      }
      coreBuf += br[i];
      i++;
    }

    const coreExp = expandSimpleExpr(coreBuf, 10);
    if (coreExp.complex) hasComplex = true;

    const effectiveCores = [];
    if (coreExp.items.length > 0) {
      if (posBehind.length > 0 || posAhead.length > 0) {
        const preList = posBehind.length > 0 ? posBehind : [''];
        const sufList = posAhead.length > 0 ? posAhead : [''];
        for (const p of preList) {
          for (const c of coreExp.items) {
            for (const s of sufList) {
              pushUnique(effectiveCores, [p + c + s]);
            }
          }
        }
      } else {
        pushUnique(effectiveCores, coreExp.items);
      }
    }

    pushUnique(allCores, effectiveCores);
    pushUnique(allNegBehind, negBehind);
    pushUnique(allNegAhead, negAhead);

    // 组合生成普通人一眼看懂的完整放行词示例（如 (?<!即)便是 -> 即便是，(?<!午后)茶(?=会) -> 午后茶会）
    if (effectiveCores.length > 0 && effectiveCores.length <= 4) {
      for (const nb of negBehind) {
        for (const c of effectiveCores) pushUnique(allExemptions, [nb + c]);
      }
      for (const na of negAhead) {
        for (const c of effectiveCores) pushUnique(allExemptions, [c + na]);
      }
    }
  }

  return {
    cores: allCores,
    exemptions: allExemptions,
    negBehind: allNegBehind,
    negAhead: allNegAhead,
    replaceString: replaceStr,
    complex: hasComplex
  };
}

function formatQuotedList(items, maxShow = 6) {
  if (!Array.isArray(items) || items.length === 0) return '';
  const shown = items.slice(0, maxShow).map(x => `「${x}」`).join('、');
  return items.length > maxShow ? `${shown} 等 ${items.length} 项` : shown;
}

/**
 * 将单条规则（内置或自定义）翻译为普通玩家一眼能看懂的自然语言摘要。
 */
export function describeRuleHuman(rule) {
  if (!rule || typeof rule !== 'object') return { headline: '自定义规则', notes: [] };
  const findRaw = rule.findRegex ?? rule.find ?? '';
  const replaceRaw = rule.replaceString ?? rule.replace ?? '';
  const isRegex = rule.isRegex !== undefined ? Boolean(rule.isRegex) : String(findRaw).startsWith('/');
  const info = parseHumanRuleInfo(findRaw, replaceRaw, isRegex);

  let headline = '';
  if (info.cores.length > 0 && info.cores.length <= 6 && !info.complex) {
    const targetText = formatQuotedList(info.cores, 4);
    headline = info.replaceString === '' ? `自动删去 ${targetText}` : `把 ${targetText} 替换为「${info.replaceString}」`;
  } else {
    headline =
      info.replaceString === ''
        ? '按匹配条件自动删去命中的片段'
        : `按匹配条件将命中片段替换为「${info.replaceString}」`;
  }

  const notes = [];
  if (info.exemptions.length > 0) {
    notes.push(`自动放行 ${formatQuotedList(info.exemptions, 6)}（命中时原样保留，不误杀）`);
  } else {
    if (info.negBehind.length > 0) notes.push(`前面紧邻 ${formatQuotedList(info.negBehind, 6)} 时不替换`);
    if (info.negAhead.length > 0) notes.push(`后面紧邻 ${formatQuotedList(info.negAhead, 6)} 时不替换`);
  }

  return { headline, notes };
}

/**
 * 将「旧规则 → 新规则」的技术正则差异翻译成大白话变更清单（如：新增放行「即便是」、替换结果改为「老板」）。
 */
export function describeRuleDiffHuman(oldRule, newRule) {
  const newInfo = parseHumanRuleInfo(
    newRule?.findRegex ?? newRule?.find ?? '',
    newRule?.replaceString ?? newRule?.replace ?? '',
    true
  );
  if (!oldRule) {
    const desc = describeRuleHuman(newRule);
    return [desc.headline, ...desc.notes];
  }
  const oldInfo = parseHumanRuleInfo(
    oldRule?.findRegex ?? oldRule?.find ?? '',
    oldRule?.replaceString ?? oldRule?.replace ?? '',
    true
  );

  const changes = [];

  // 1. 放行词（环视排除）增减 —— 误杀修复最常见场景
  const addedEx = newInfo.exemptions.filter(x => !oldInfo.exemptions.includes(x));
  const removedEx = oldInfo.exemptions.filter(x => !newInfo.exemptions.includes(x));
  if (addedEx.length > 0) {
    changes.push(`新增放行 ${formatQuotedList(addedEx, 6)}（遇到这些词原样保留，不再误杀）`);
  }
  if (removedEx.length > 0) {
    changes.push(`取消放行 ${formatQuotedList(removedEx, 6)}（之后会重新参与替换）`);
  }

  if (addedEx.length === 0 && removedEx.length === 0) {
    const addedNB = newInfo.negBehind.filter(x => !oldInfo.negBehind.includes(x));
    const removedNB = oldInfo.negBehind.filter(x => !newInfo.negBehind.includes(x));
    const addedNA = newInfo.negAhead.filter(x => !oldInfo.negAhead.includes(x));
    const removedNA = oldInfo.negAhead.filter(x => !newInfo.negAhead.includes(x));
    if (addedNB.length > 0) changes.push(`新增前置保护：前面带 ${formatQuotedList(addedNB, 6)} 时不再误杀`);
    if (removedNB.length > 0) changes.push(`移除前置保护：${formatQuotedList(removedNB, 6)}`);
    if (addedNA.length > 0) changes.push(`新增后置保护：后面跟 ${formatQuotedList(addedNA, 6)} 时不再误杀`);
    if (removedNA.length > 0) changes.push(`移除后置保护：${formatQuotedList(removedNA, 6)}`);
  }

  // 2. 替换目标词变更
  if (oldInfo.replaceString !== newInfo.replaceString) {
    const fromLabel = oldInfo.replaceString === '' ? '直接删除' : `「${oldInfo.replaceString}」`;
    const toLabel = newInfo.replaceString === '' ? '直接删除' : `「${newInfo.replaceString}」`;
    changes.push(`替换结果改为：${fromLabel} → ${toLabel}`);
  }

  // 3. 拦截核心词增减
  if (!oldInfo.complex && !newInfo.complex) {
    const addedCores = newInfo.cores.filter(x => !oldInfo.cores.includes(x));
    const removedCores = oldInfo.cores.filter(x => !newInfo.cores.includes(x));
    if (addedCores.length > 0) changes.push(`新增拦截词：${formatQuotedList(addedCores, 6)}`);
    if (removedCores.length > 0) changes.push(`不再拦截：${formatQuotedList(removedCores, 6)}`);
  }

  if (changes.length === 0) {
    changes.push('调整了规则的匹配条件（点击下方「查看正则细节」可核对具体表达式）');
  }
  return changes;
}

export function previewImportConfigData(rawInput, currentConfig = DEFAULT_CONFIG, options = {}) {
  const mode = options.mode === 'replace' ? 'replace' : 'merge';
  const { sourceKind, incomingPartial } = parseIncomingPayload(rawInput);
  const cur = normalizeConfig(currentConfig);
  const incoming = normalizeConfig(
    sourceKind === 'studio-patch'
      ? {
          ...cur,
          disabledRules: incomingPartial.disabledRules,
          ruleOverrides: incomingPartial.ruleOverrides,
          customRules: incomingPartial.customRules
        }
      : incomingPartial
  );

  const curWl = new Set(cur.whitelist);
  const addedWhitelist = incoming.whitelist.filter(w => !curWl.has(w));
  const removedWhitelist = mode === 'replace' ? cur.whitelist.filter(w => !incoming.whitelist.includes(w)) : [];

  const curExBlocks = new Set(cur.excludeBlocks);
  const addedExcludeBlocks = incoming.excludeBlocks.filter(x => !curExBlocks.has(x));
  const removedExcludeBlocks =
    mode === 'replace' ? cur.excludeBlocks.filter(x => !incoming.excludeBlocks.includes(x)) : [];

  const curExVars = new Set(cur.excludeVarKeys);
  const addedExcludeVarKeys = incoming.excludeVarKeys.filter(x => !curExVars.has(x));
  const removedExcludeVarKeys =
    mode === 'replace' ? cur.excludeVarKeys.filter(x => !incoming.excludeVarKeys.includes(x)) : [];

  const curDis = new Set(cur.disabledRules);
  const incDis = new Set(incoming.disabledRules);
  const addedDisabled = incoming.disabledRules.filter(d => !curDis.has(d));
  const removedDisabled = mode === 'replace' ? cur.disabledRules.filter(d => !incDis.has(d)) : [];

  const overrideChanges = [];
  const conflicts = [];
  for (const [name, incOv] of Object.entries(incoming.ruleOverrides)) {
    const localOv = cur.ruleOverrides[name];
    const base = BUILTIN_MAP.get(name);
    if (!localOv) {
      overrideChanges.push({
        kind: 'add',
        name,
        base: base ? { findRegex: base.findRegex, replaceString: base.replaceString } : null,
        incoming: incOv
      });
    } else if (localOv.findRegex !== incOv.findRegex || localOv.replaceString !== incOv.replaceString) {
      conflicts.push({ kind: 'override-conflict', name, local: localOv, incoming: incOv });
      overrideChanges.push({ kind: 'overwrite', name, local: localOv, incoming: incOv });
    }
  }
  const removedOverrides =
    mode === 'replace'
      ? Object.entries(cur.ruleOverrides)
          .filter(([name]) => !Object.prototype.hasOwnProperty.call(incoming.ruleOverrides, name))
          .map(([name, ov]) => ({ name, local: ov }))
      : [];

  const keyOf = r => `${r.isRegex ? 'R' : 'T'}\0${r.find}\0${r.replace}`;
  const curCustomMap = new Map(cur.customRules.map(r => [keyOf(r), r]));
  const incCustomKeys = new Set(incoming.customRules.map(r => keyOf(r)));
  const addedCustom = [];
  const updatedCustom = [];
  for (const r of incoming.customRules) {
    const k = keyOf(r);
    if (!curCustomMap.has(k)) {
      addedCustom.push(r);
    } else {
      const prev = curCustomMap.get(k);
      if (prev.name !== r.name || prev.enabled !== r.enabled) {
        updatedCustom.push({ local: prev, incoming: r });
      }
    }
  }
  const removedCustom =
    mode === 'replace' ? cur.customRules.filter(r => !incCustomKeys.has(keyOf(r))) : [];

  const flagLabels = [
    ['enabled', '启用自动杀古风'],
    ['builtinEnabled', '启用内置规则'],
    ['customEnabled', '启用自定义规则'],
    ['protectCodeAndTags', '保护代码块与 HTML 标签'],
    ['handleSwipe', '切换 Swipe 自动处理'],
    ['skipThinkBlock', '跳过思考链（含常见思维链标签）'],
    ['showToast', '替换后弹出轻提示'],
    ['sanitizeVariables', '同步净化楼层变量文本'],
    ['sanitizeChatVariables', '变量净化包含聊天级变量']
  ];
  const result = importConfigData(rawInput, cur, { mode });
  const flagChanges = flagLabels
    .filter(([k]) => Boolean(cur[k]) !== Boolean(result.config[k]))
    .map(([key, label]) => ({ key, label, from: Boolean(cur[key]), to: Boolean(result.config[key]) }));

  return {
    sourceKind,
    mode,
    flagChanges,
    addedWhitelist,
    removedWhitelist,
    addedExcludeBlocks,
    removedExcludeBlocks,
    addedExcludeVarKeys,
    removedExcludeVarKeys,
    addedDisabled,
    removedDisabled,
    overrideChanges,
    removedOverrides,
    addedCustom,
    updatedCustom,
    removedCustom,
    conflicts,
    nextConfig: result.config,
    summary: result.summary
  };
}

/**
 * 解析并导入配置 JSON（支持本脚本 schema、纯 config 对象、以及工作台 anti-archaic-patch-v1 补丁包）。
 */
export function importConfigData(rawInput, currentConfig = DEFAULT_CONFIG, options = {}) {
  const mode = options.mode === 'replace' ? 'replace' : 'merge';
  const { sourceKind, incomingPartial } = parseIncomingPayload(rawInput);

  const cur = normalizeConfig(currentConfig);
  const incoming = normalizeConfig(
    sourceKind === 'studio-patch'
      ? {
          ...cur,
          disabledRules: incomingPartial.disabledRules,
          ruleOverrides: incomingPartial.ruleOverrides,
          customRules: incomingPartial.customRules
        }
      : incomingPartial
  );

  let merged;
  if (mode === 'replace') {
    merged = incoming;
  } else {
    const customBySig = new Map();
    const keyOf = r => `${r.isRegex ? 'R' : 'T'}\0${r.find}\0${r.replace}`;
    for (const r of cur.customRules) customBySig.set(keyOf(r), r);
    for (const r of incoming.customRules) {
      const k = keyOf(r);
      if (customBySig.has(k)) {
        const prev = customBySig.get(k);
        customBySig.set(k, { ...prev, name: r.name, enabled: r.enabled });
      } else {
        customBySig.set(k, r);
      }
    }

    const mergedHistory = { ...cur.ruleHistory };
    for (const [name, list] of Object.entries(incoming.ruleHistory || {})) {
      const existing = mergedHistory[name] || [];
      mergedHistory[name] = [...existing, ...list].slice(0, MAX_RULE_HISTORY);
    }
    // 合并覆盖前将本地旧覆写压入历史栈，避免丢失
    for (const [name, incOv] of Object.entries(incoming.ruleOverrides)) {
      const localOv = cur.ruleOverrides[name];
      if (localOv && (localOv.findRegex !== incOv.findRegex || localOv.replaceString !== incOv.replaceString)) {
        const list = [...(mergedHistory[name] || [])];
        list.unshift({
          findRegex: localOv.findRegex,
          replaceString: localOv.replaceString,
          savedAt: new Date().toISOString(),
          note: '导入覆盖前备份'
        });
        mergedHistory[name] = list.slice(0, MAX_RULE_HISTORY);
      }
    }

    const pickBool = key =>
      sourceKind !== 'studio-patch' &&
      Object.prototype.hasOwnProperty.call(incomingPartial, key) &&
      typeof incomingPartial[key] === 'boolean'
        ? incoming[key]
        : cur[key];

    merged = normalizeConfig({
      enabled: pickBool('enabled'),
      builtinEnabled: pickBool('builtinEnabled'),
      customEnabled: pickBool('customEnabled'),
      protectCodeAndTags: pickBool('protectCodeAndTags'),
      skipThinkBlock: pickBool('skipThinkBlock'),
      handleSwipe: pickBool('handleSwipe'),
      showToast: pickBool('showToast'),
      sanitizeVariables: pickBool('sanitizeVariables'),
      sanitizeChatVariables: pickBool('sanitizeChatVariables'),
      whitelist: [...cur.whitelist, ...incoming.whitelist],
      excludeBlocks: [...cur.excludeBlocks, ...incoming.excludeBlocks],
      excludeVarKeys: [...cur.excludeVarKeys, ...incoming.excludeVarKeys],
      disabledRules: [...cur.disabledRules, ...incoming.disabledRules],
      ruleOverrides: { ...cur.ruleOverrides, ...incoming.ruleOverrides },
      ruleHistory: mergedHistory,
      customRules: [...customBySig.values()]
    });
  }

  return {
    sourceKind,
    mode,
    config: merged,
    summary: {
      whitelistCount: merged.whitelist.length,
      disabledCount: merged.disabledRules.length,
      overrideCount: Object.keys(merged.ruleOverrides).length,
      customRuleCount: merged.customRules.length
    }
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
  const jsonPatchTokenIndices = [];
  const prefix = makeSentinelPrefix(text);
  let cur = text;

  const maskPattern = (re, kind = 'mask') => {
    cur = cur.replace(re, match => {
      const id = tokens.length;
      const placeholder = `${prefix}${id}\uE001`;
      tokens.push([placeholder, match]);
      if (kind === 'jsonpatch') jsonPatchTokenIndices.push(id);
      return placeholder;
    });
  };

  const blockParts = [];
  const customRegexBlocks = [];
  const excludeTagNames = [];
  if (config.skipThinkBlock) {
    excludeTagNames.push(...BUILTIN_THINK_TAGS);
  }
  if (Array.isArray(config.excludeBlocks) && config.excludeBlocks.length > 0) {
    for (const item of config.excludeBlocks) {
      if (typeof item !== 'string' || !item) continue;
      if (item.startsWith('/') && item.lastIndexOf('/') > 0) {
        const parsed = parseRulePattern(item, true);
        if (parsed.ok) customRegexBlocks.push(parsed.re);
      } else {
        excludeTagNames.push(item);
      }
    }
  }
  if (excludeTagNames.length > 0) {
    const uniqTags = Array.from(new Set(excludeTagNames)).sort((a, b) => b.length - a.length);
    const tagAlternation = uniqTags.map(escapeRegExp).join('|');
    blockParts.push(`<(?<aaExTag>${tagAlternation})(?:\\s[^>]*)?>[\\s\\S]*?<\\/\\k<aaExTag>>`);
  }
  if (config.protectCodeAndTags) {
    blockParts.push(
      '```[\\s\\S]*?```',
      '<style\\b[^>]*>[\\s\\S]*?<\\/style>',
      '<script\\b[^>]*>[\\s\\S]*?<\\/script>',
      '<!--[\\s\\S]*?-->',
      '<%[\\s\\S]*?%>',
      '\\{\\{(?:(?!\\{\\{|\\}\\})[\\s\\S])*?\\}\\}'
    );
  }
  if (config.protectCodeAndTags || config.sanitizeVariables) {
    blockParts.push('<(?<aaJpTag>JSONPatch|UpdateVariable)\\b[^>]*>[\\s\\S]*?<\\/\\k<aaJpTag>>');
  }

  // 用户自定义排除正则优先于代码块/注释/<JSONPatch> 掩码执行，避免被前置占位符破坏或被 <JSONPatch> 击穿
  for (const re of customRegexBlocks) {
    try {
      re.lastIndex = 0;
      maskPattern(re);
    } catch {
      // ignore
    }
  }

  if (blockParts.length > 0) {
    const combinedBlockRe = new RegExp(blockParts.join('|'), 'gi');
    cur = cur.replace(combinedBlockRe, (...args) => {
      const match = args[0];
      const groups = args[args.length - 1];
      const id = tokens.length;
      const placeholder = `${prefix}${id}\uE001`;
      tokens.push([placeholder, match]);
      // 仅当真正命中 aaJpTag 分支（而非用户显式加入 excludeBlocks 的 aaExTag）时才进入 JSONPatch 净化队列
      if (groups && typeof groups === 'object' && groups.aaJpTag) {
        jsonPatchTokenIndices.push(id);
      }
      return placeholder;
    });
  }

  if (config.protectCodeAndTags) {
    maskPattern(/`[^`\n]+`/g);
    maskPattern(/<\/?[a-zA-Z][a-zA-Z0-9:-]*(?:\s+[a-zA-Z_:][-a-zA-Z0-9_:.]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*\s*\/?>/g);
  }

  if (config.whitelist.length > 0) {
    const sorted = [...config.whitelist].sort((a, b) => b.length - a.length);
    for (const word of sorted) {
      maskPattern(new RegExp(escapeRegExp(word), 'g'));
    }
  }

  return { masked: cur, tokens, jsonPatchTokenIndices };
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
 * 按 ECMAScript String.prototype.replace 语义展开替换模板中的 $ 特殊序列（$&、$`、$'、$1..$99、$<name>、$$）。
 */
function expandReplacementTemplate(template, match, captures, offset, fullStr, groups) {
  if (!template.includes('$')) return template;
  return template.replace(/\$([$&`']|\d{1,2}|<([^>]+)>)/g, (seq, token, groupName) => {
    if (token === '$') return '$';
    if (token === '&') return match;
    if (token === '`') return fullStr.slice(0, offset);
    if (token === "'") return fullStr.slice(offset + match.length);
    if (groupName !== undefined) {
      return groups && groups[groupName] !== undefined ? groups[groupName] : '';
    }
    const idx = Number(token);
    if (idx >= 1 && idx <= captures.length) {
      return captures[idx - 1] === undefined ? '' : captures[idx - 1];
    }
    return seq;
  });
}

/**
 * 纯函数替换引擎：执行全部启用内置规则（含单条覆写）+ 安全区保护 + 白名单 + 用户自定义规则，
 * 并精准记录每一处实际替换的 `from -> to`、所属规则与前后上下文。
 */
export function applyAntiArchaic(text, userConfig = DEFAULT_CONFIG) {
  if (typeof text !== 'string' || !text) {
    return { text: text ?? '', changed: false, hitCount: 0, hits: [], details: [] };
  }
  const config = normalizeConfig(userConfig);
  if (!config.enabled) {
    return { text, changed: false, hitCount: 0, hits: [], details: [] };
  }

  const disabledSet = new Set(config.disabledRules);
  const { masked, tokens, jsonPatchTokenIndices } = protectSegments(text, config);
  let cur = masked;
  const hits = [];
  const details = [];
  let hitCount = 0;

  const cleanContext = str => restoreSegments(str, tokens).replace(/\s+/g, ' ');

  const runCompiled = (ruleName, re, replaceString, isCustom = false) => {
    re.lastIndex = 0;
    if (!re.test(cur)) return;
    re.lastIndex = 0;
    let ruleHits = 0;
    const next = cur.replace(re, (...args) => {
      const match = args[0];
      const lastArg = args[args.length - 1];
      const hasGroups = lastArg && typeof lastArg === 'object';
      const groups = hasGroups ? lastArg : undefined;
      const fullStr = hasGroups ? args[args.length - 2] : args[args.length - 1];
      const offset = hasGroups ? args[args.length - 3] : args[args.length - 2];
      const captures = args.slice(1, hasGroups ? args.length - 3 : args.length - 2);
      const replaced = expandReplacementTemplate(replaceString, match, captures, offset, fullStr, groups);
      if (replaced !== match) {
        ruleHits++;
        const ctxBeforeRaw = fullStr.slice(Math.max(0, offset - 10), offset);
        const ctxAfterRaw = fullStr.slice(offset + match.length, Math.min(fullStr.length, offset + match.length + 10));
        details.push({
          from: restoreSegments(match, tokens),
          to: restoreSegments(replaced, tokens),
          rule: ruleName,
          isCustom,
          contextBefore: cleanContext(ctxBeforeRaw),
          contextAfter: cleanContext(ctxAfterRaw)
        });
      }
      return replaced;
    });
    if (ruleHits > 0) {
      cur = next;
      hits.push({ name: ruleName, count: ruleHits });
      hitCount += ruleHits;
    }
  };

  if (config.builtinEnabled) {
    for (const rule of COMPILED_RULES) {
      if (disabledSet.has(rule.name)) continue;
      const ov = config.ruleOverrides[rule.name];
      if (ov) {
        const parsed = parseRulePattern(ov.findRegex, true);
        if (parsed.ok) {
          runCompiled(rule.name, parsed.re, ov.replaceString, false);
        }
      } else {
        runCompiled(rule.name, rule.re, rule.replaceString, false);
      }
    }
  }

  if (config.customEnabled) {
    for (const item of config.customRules) {
      if (!item.enabled) continue;
      const parsed = parseRulePattern(item.find, item.isRegex);
      if (parsed.ok) {
        runCompiled(item.name, parsed.re, item.replace, true);
      }
    }
  }

  if (config.sanitizeVariables && jsonPatchTokenIndices.length > 0) {
    const patchCfg = { ...config, enabled: true, sanitizeVariables: false };
    const hitMap = new Map(hits.map(h => [h.name, h.count]));
    let anyPatchChanged = false;
    for (const idx of jsonPatchTokenIndices) {
      const pair = tokens[idx];
      if (!pair) continue;
      const patchRes = sanitizeJsonPatchBlocksInMessage(pair[1], patchCfg);
      if (patchRes.changed) {
        anyPatchChanged = true;
        pair[1] = patchRes.text;
        mergeRuleHitMap(hitMap, patchRes.hits);
        hitCount += patchRes.hitCount;
        details.push(...patchRes.details);
      }
    }
    if (anyPatchChanged) {
      hits.length = 0;
      for (const [name, count] of hitMap.entries()) {
        hits.push({ name, count });
      }
    }
  }

  const restored = restoreSegments(cur, tokens);
  return {
    text: restored,
    changed: restored !== text,
    hitCount,
    hits,
    details
  };
}

const DEFAULT_PROTECTED_VAR_KEYS = new Set([
  'initialized_lorebooks',
  'schema',
  '$schema',
  '$meta',
  '__meta',
  '$internal'
]);

const MVU_SKIP_VAR_KEYS = new Set([
  ...DEFAULT_PROTECTED_VAR_KEYS,
  'stat_data',
  'display_data',
  'delta_data'
]);

function shouldSkipVariableString(str) {
  if (!str || !str.trim()) return true;
  const trimmed = str.trim();
  if (/^(?:https?|mailto|data|blob|file|javascript):/i.test(trimmed)) return true;
  if (/^\.{0,2}\/[^\s，。！？、；：“”"'（）()]+$/.test(trimmed)) return true;
  if (/^[^\s，。！？、；：“”"'（）()]+\.(?:png|jpe?g|webp|gif|svg|ico|mp3|wav|ogg|mp4|webm|css|js|mjs|json|html?|ya?ml|woff2?)$/i.test(trimmed)) {
    return true;
  }
  return false;
}

function isPlainObjectOrArray(val) {
  if (!val || typeof val !== 'object') return false;
  if (Array.isArray(val)) return true;
  if (Object.prototype.toString.call(val) !== '[object Object]') return false;
  const proto = Object.getPrototypeOf(val);
  return proto === null || Object.getPrototypeOf(proto) === null;
}

function mergeRuleHitMap(targetMap, hits) {
  for (const h of hits || []) {
    targetMap.set(h.name, (targetMap.get(h.name) || 0) + h.count);
  }
}

function hitMapToArray(hitMap) {
  return [...hitMap.entries()].map(([name, count]) => ({ name, count }));
}

function runVariableTreeSanitizer(input, userConfig = DEFAULT_CONFIG, { inPlace = false, pathPrefix = '', skipKeys } = {}) {
  const config = normalizeConfig(userConfig);
  if (!config.enabled || input === null || input === undefined) {
    return { data: input, changed: false, hitCount: 0, hits: [], details: [] };
  }

  const protectedKeys = skipKeys instanceof Set ? skipKeys : DEFAULT_PROTECTED_VAR_KEYS;
  const userExcludeVarExact = new Set();
  const userExcludeVarPrefixes = [];
  for (const rawKey of config.excludeVarKeys || []) {
    const norm = String(rawKey || '').trim().toLowerCase();
    if (!norm) continue;
    if (norm.endsWith('*') && norm.length > 1) {
      userExcludeVarPrefixes.push(norm.slice(0, -1));
    } else {
      userExcludeVarExact.add(norm);
    }
  }
  const isSkippedVarKey = key => {
    if (protectedKeys.has(key) || key.startsWith('__')) return true;
    // 默认保护常见预设宏隐藏变量槽位（如 chat.VOID / VOID1 / VOID2），避免洗坏预设提示词
    if (/^VOID\d*$/i.test(key)) return true;
    const lower = key.toLowerCase();
    if (userExcludeVarExact.has(lower)) return true;
    for (const p of userExcludeVarPrefixes) {
      if (lower.startsWith(p)) return true;
    }
    return false;
  };
  const textConfig = { ...config, enabled: true, sanitizeVariables: false };
  const hitMap = new Map();
  const details = [];
  let hitCount = 0;
  let changed = false;
  const visiting = new WeakSet();
  const visitedInPlace = new WeakSet();
  const clonedMap = new WeakMap();

  const walk = (node, curPath, depth, localInPlace) => {
    if (depth > 32) return node;
    if (typeof node === 'string') {
      if (shouldSkipVariableString(node)) return node;
      const trimmed = node.trim();
      if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
        try {
          const parsedJson = JSON.parse(node);
          if (isPlainObjectOrArray(parsedJson)) {
            const beforeHits = hitCount;
            const jsonPath = curPath ? `${curPath}(json)` : '(json)';
            const nextParsed = walk(parsedJson, jsonPath, depth + 1, false);
            if (hitCount > beforeHits) {
              const lead = /^\s*/.exec(node)[0];
              const trail = /\s*$/.exec(node)[0];
              const serialized = /\n/.test(node)
                ? JSON.stringify(nextParsed, null, 2)
                : JSON.stringify(nextParsed);
              return `${lead}${serialized}${trail}`;
            }
            return node;
          }
        } catch {
          // 非合法 JSON，按普通自然语言字符串继续清洗
        }
      }
      const res = applyAntiArchaic(node, textConfig);
      if (!res.changed) return node;
      changed = true;
      hitCount += res.hitCount;
      mergeRuleHitMap(hitMap, res.hits);
      for (const d of res.details) {
        details.push(curPath ? { ...d, varPath: curPath } : d);
      }
      return res.text;
    }

    if (!isPlainObjectOrArray(node)) return node;
    if (visiting.has(node)) return node;
    if (localInPlace) {
      if (visitedInPlace.has(node)) return node;
      visitedInPlace.add(node);
    } else if (clonedMap.has(node)) {
      return clonedMap.get(node);
    }

    visiting.add(node);
    try {
      if (Array.isArray(node)) {
        if (localInPlace) {
          for (let i = 0; i < node.length; i++) {
            const nextVal = walk(node[i], curPath ? `${curPath}[${i}]` : `[${i}]`, depth + 1, localInPlace);
            if (nextVal !== node[i]) node[i] = nextVal;
          }
          return node;
        }
        const outArr = [];
        clonedMap.set(node, outArr);
        for (let i = 0; i < node.length; i++) {
          outArr.push(walk(node[i], curPath ? `${curPath}[${i}]` : `[${i}]`, depth + 1, localInPlace));
        }
        return outArr;
      }

      const keys = Object.keys(node);
      const out = localInPlace ? node : {};
      if (!localInPlace) clonedMap.set(node, out);
      for (const k of keys) {
        if (isSkippedVarKey(k)) {
          if (!localInPlace) out[k] = node[k];
          continue;
        }
        const nextPath = curPath ? `${curPath}.${k}` : k;
        const prevVal = node[k];
        const nextVal = walk(prevVal, nextPath, depth + 1, localInPlace);
        if (localInPlace) {
          if (nextVal !== prevVal) out[k] = nextVal;
        } else {
          out[k] = nextVal;
        }
      }
      return out;
    } finally {
      visiting.delete(node);
    }
  };

  const data = walk(input, pathPrefix, 0, inPlace);
  return {
    data,
    changed,
    hitCount,
    hits: hitMapToArray(hitMap),
    details
  };
}

/**
 * 纯函数变量树净化器（不可变拷贝）：递归清洗对象/数组中的自然语言字符串值，严格保留所有键名、路径、数字、布尔值与系统元数据。
 */
export function sanitizeVariableTree(input, userConfig = DEFAULT_CONFIG, options = {}) {
  return runVariableTreeSanitizer(input, userConfig, { ...options, inPlace: false });
}

/**
 * 原地变量树净化器（供 MVU 事件等要求直接修改传入对象的场景使用），同样严格只改值、不动键名与结构。
 */
export function sanitizeVariableTreeInPlace(target, userConfig = DEFAULT_CONFIG, options = {}) {
  return runVariableTreeSanitizer(target, userConfig, { ...options, inPlace: true });
}

/**
 * 仅对消息文本中 <JSONPatch> 块内各操作项的 value 字段执行去古风，严格保留 op/path/from 与 JSON 结构；解析失败时原样跳过。
 */
export function sanitizeJsonPatchBlocksInMessage(text, userConfig = DEFAULT_CONFIG) {
  if (typeof text !== 'string' || !text || !/<JSONPatch\b/i.test(text)) {
    return { text: text ?? '', changed: false, hitCount: 0, hits: [], details: [] };
  }
  const config = normalizeConfig(userConfig);
  if (!config.enabled) {
    return { text, changed: false, hitCount: 0, hits: [], details: [] };
  }

  const hitMap = new Map();
  const details = [];
  let hitCount = 0;
  let blockChanged = false;

  const nextText = text.replace(/<JSONPatch\b([^>]*)>([\s\S]*?)<\/JSONPatch>/gi, (full, attrs, inner) => {
    const leadMatch = /^(\s*)/.exec(inner);
    const trailMatch = /(\s*)$/.exec(inner);
    const lead = leadMatch ? leadMatch[1] : '';
    const trail = trailMatch ? trailMatch[1] : '';
    const trimmed = inner.trim();
    if (!trimmed) return full;

    let fenceHead = '';
    let fenceTail = '';
    let jsonRaw = trimmed;
    const fenceMatch = /^(```(?:json)?\s*\r?\n?)([\s\S]*?)(\r?\n?```)$/i.exec(trimmed);
    if (fenceMatch) {
      fenceHead = fenceMatch[1];
      jsonRaw = fenceMatch[2].trim();
      fenceTail = fenceMatch[3];
    }

    let parsed;
    try {
      parsed = JSON.parse(jsonRaw);
    } catch {
      return full;
    }
    if (!Array.isArray(parsed)) return full;

    let arrayChanged = false;
    const nextArr = parsed.map((opItem, idx) => {
      if (!opItem || typeof opItem !== 'object' || Array.isArray(opItem)) return opItem;
      if (String(opItem.op || '').toLowerCase() === 'test') return opItem;
      if (!Object.prototype.hasOwnProperty.call(opItem, 'value')) return opItem;
      const pathLabel = typeof opItem.path === 'string' && opItem.path ? `patch:${opItem.path}` : `patch[${idx}]`;
      const valRes = sanitizeVariableTree(opItem.value, { ...config, enabled: true }, { pathPrefix: pathLabel });
      if (!valRes.changed) return opItem;
      arrayChanged = true;
      hitCount += valRes.hitCount;
      mergeRuleHitMap(hitMap, valRes.hits);
      details.push(...valRes.details);
      return { ...opItem, value: valRes.data };
    });

    if (!arrayChanged) return full;
    blockChanged = true;
    const multiline = /\n/.test(jsonRaw);
    const serialized = multiline ? JSON.stringify(nextArr, null, 2) : JSON.stringify(nextArr);
    return `<JSONPatch${attrs}>${lead}${fenceHead}${serialized}${fenceTail}${trail}</JSONPatch>`;
  });

  return {
    text: nextText,
    changed: blockChanged,
    hitCount,
    hits: hitMapToArray(hitMap),
    details
  };
}

// ===========================================================================
// 正文可疑词抓词、原句反推与差异溯源修补（纯浏览器无依赖版，对齐工作台能力）
// ===========================================================================

function splitTopLevelBranches(pattern) {
  const branches = [];
  let depth = 0;
  let inClass = false;
  let escaped = false;
  let start = 0;
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '[' && !inClass) {
      inClass = true;
      continue;
    }
    if (ch === ']' && inClass) {
      inClass = false;
      continue;
    }
    if (!inClass) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === '|' && depth === 0) {
        branches.push(pattern.slice(start, i));
        start = i + 1;
      }
    }
  }
  branches.push(pattern.slice(start));
  return branches;
}

function stripBalancedOuterGroup(pattern) {
  let s = pattern;
  while (s.length >= 2 && s[0] === '(' && s[s.length - 1] === ')') {
    let depth = 0;
    let inClass = false;
    let escaped = false;
    let wrapsAll = true;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        escaped = true;
        continue;
      }
      if (ch === '[' && !inClass) {
        inClass = true;
        continue;
      }
      if (ch === ']' && inClass) {
        inClass = false;
        continue;
      }
      if (!inClass) {
        if (ch === '(') depth++;
        else if (ch === ')') {
          depth--;
          if (depth === 0 && i < s.length - 1) {
            wrapsAll = false;
            break;
          }
        }
      }
    }
    if (!wrapsAll || depth !== 0) break;
    if (s.startsWith('(?:')) s = s.slice(3, -1);
    else if (/^\(\?[=!<]/.test(s)) break;
    else s = s.slice(1, -1);
  }
  return s;
}

function stripLookarounds(pattern) {
  let out = '';
  let i = 0;
  while (i < pattern.length) {
    if (pattern[i] === '(' && pattern[i + 1] === '?' && /^(?:=|!|<=|<!)/.test(pattern.slice(i + 2))) {
      let depth = 1;
      let inClass = false;
      let escaped = false;
      i += 2;
      while (i < pattern.length && depth > 0) {
        const ch = pattern[i];
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '[' && !inClass) inClass = true;
        else if (ch === ']' && inClass) inClass = false;
        else if (!inClass) {
          if (ch === '(') depth++;
          else if (ch === ')') depth--;
        }
        i++;
      }
      continue;
    }
    out += pattern[i++];
  }
  return out;
}

function expandPatternToSamples(findRegex, limit = 24) {
  const parsed = parseRulePattern(findRegex, true);
  if (!parsed.ok) return [];
  const cleaned = stripBalancedOuterGroup(stripLookarounds(parsed.source));
  const branches = splitTopLevelBranches(cleaned);
  const results = [];
  const seen = new Set();

  for (const rawBr of branches) {
    if (results.length >= limit) break;
    const br = stripBalancedOuterGroup(rawBr.trim());
    if (!br) continue;
    // 处理简单的末尾可选组或字符类
    const optClean = br.replace(/\(\?:[^()]+\)\?/g, '').replace(/\\(.)/g, '$1');
    const clsMatch = /^([^[\]()|+*?]+)\[([^\]^]+)\]([^[\]()|+*?]*)$/.exec(optClean);
    if (clsMatch) {
      for (const ch of clsMatch[2]) {
        const word = `${clsMatch[1]}${ch}${clsMatch[3]}`;
        if (word && !seen.has(word)) {
          seen.add(word);
          results.push(word);
          if (results.length >= limit) break;
        }
      }
      continue;
    }
    if (!/[\\[\]()+*?^$|]/.test(optClean)) {
      if (optClean && !seen.has(optClean)) {
        seen.add(optClean);
        results.push(optClean);
      }
    }
  }
  return results;
}

function getEffectiveBuiltinList(userConfig) {
  const cfg = normalizeConfig(userConfig);
  if (!cfg.builtinEnabled) return [];
  const disabledSet = new Set(cfg.disabledRules);
  const list = [];
  for (const r of COMPILED_RULES) {
    if (disabledSet.has(r.name)) continue;
    const ov = cfg.ruleOverrides[r.name];
    if (ov) {
      const parsed = parseRulePattern(ov.findRegex, true);
      if (parsed.ok) {
        list.push({
          name: r.name,
          file: r.file,
          findRegex: parsed.normalizedRegex,
          replaceString: ov.replaceString,
          re: parsed.re
        });
      }
    } else {
      list.push(r);
    }
  }
  return list;
}

/**
 * 扫描正文中的可疑替换词，并正向验证反推“可能的原句”候选。
 */
export function scanSuspectsInText(text, userConfig = DEFAULT_CONFIG) {
  if (!text || typeof text !== 'string') return [];
  const rules = getEffectiveBuiltinList(userConfig);
  const byRep = new Map();
  for (const r of rules) {
    if (!r.replaceString) continue;
    if (!byRep.has(r.replaceString)) byRep.set(r.replaceString, []);
    byRep.get(r.replaceString).push(r);
  }

  const hits = [];
  for (const [rep, ruleList] of byRep.entries()) {
    let idx = text.indexOf(rep);
    while (idx >= 0) {
      const ctxBefore = text.slice(Math.max(0, idx - 8), idx);
      const ctxAfter = text.slice(idx + rep.length, Math.min(text.length, idx + rep.length + 8));
      const candidates = [];
      const seenWord = new Set();

      for (const r of ruleList) {
        const samples = expandPatternToSamples(r.findRegex, 16);
        for (const word of samples) {
          if (word === rep || seenWord.has(word)) continue;
          const testWindow = ctxBefore + word + ctxAfter;
          r.re.lastIndex = 0;
          if (r.re.test(testWindow)) {
            r.re.lastIndex = 0;
            const out = testWindow.replace(r.re, r.replaceString);
            if (out === ctxBefore + rep + ctxAfter) {
              seenWord.add(word);
              candidates.push({
                word,
                ruleName: r.name,
                preview: `${ctxBefore}【${word}】${ctxAfter}`
              });
              if (candidates.length >= 24) break;
            }
          }
        }
        if (candidates.length >= 24) break;
      }

      if (candidates.length > 0) {
        const highSuspicion =
          rep.length >= 2 ||
          /我[我面旁着这那]|个我|的我/.test(ctxBefore.slice(-2) + rep + ctxAfter.slice(0, 2));
        hits.push({
          start: idx,
          end: idx + rep.length,
          replaceString: rep,
          ctxBefore,
          ctxAfter,
          highSuspicion,
          candidates
        });
      }
      idx = text.indexOf(rep, idx + 1);
    }
  }

  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  // 保留不同位置，去除完全被更长替换词吞掉的同起点短词
  const dedup = [];
  for (const h of hits) {
    const prev = dedup[dedup.length - 1];
    if (prev && h.start >= prev.start && h.end <= prev.end) continue;
    dedup.push(h);
  }
  return dedup;
}

function buildExclusionPatchOptions(rule, matchedText, ctxBefore, ctxAfter) {
  const parsed = parseRulePattern(rule.findRegex, true);
  if (!parsed.ok) return [];
  const inner = stripBalancedOuterGroup(parsed.source);
  const branches = splitTopLevelBranches(inner);
  const fullWindow = ctxBefore + matchedText + ctxAfter;
  const targetStart = ctxBefore.length;
  const targetEnd = targetStart + matchedText.length;

  let hitBranchIdx = -1;
  for (let i = 0; i < branches.length; i++) {
    try {
      const brRe = new RegExp(branches[i], parsed.flags);
      let m;
      while ((m = brRe.exec(fullWindow)) !== null) {
        if (m[0] === '') {
          brRe.lastIndex++;
          continue;
        }
        if (m.index === targetStart && m.index + m[0].length === targetEnd) {
          hitBranchIdx = i;
          break;
        }
      }
      if (hitBranchIdx >= 0) break;
    } catch {
      // ignore
    }
  }
  if (hitBranchIdx < 0) return [];

  const targetBr = branches[hitBranchIdx];
  const prev1 = ctxBefore.slice(-1);
  const prev2 = ctxBefore.slice(-2);
  const next1 = ctxAfter.slice(0, 1);
  const next2 = ctxAfter.slice(0, 2);

  const rebuild = nextBr => {
    const copy = [...branches];
    copy[hitBranchIdx] = nextBr;
    return `/${copy.join('|')}/${parsed.flags}`;
  };

  const options = [];
  const addOpt = (id, label, nextBr) => {
    const nextFindRegex = rebuild(nextBr);
    const check = parseRulePattern(nextFindRegex, true);
    if (!check.ok) return;
    check.re.lastIndex = 0;
    const out = fullWindow.replace(check.re, rule.replaceString);
    if (out === fullWindow && !options.some(o => o.nextFindRegex === nextFindRegex)) {
      options.push({ id, label, nextFindRegex });
    }
  };

  if (prev1 && !/\s/.test(prev1)) {
    addOpt('lb1', `排除前 1 字「${prev1}」（防“${prev1}${matchedText}”误杀）`, `(?<!${escapeRegExp(prev1)})${targetBr}`);
  }
  if (prev2 && prev2.length === 2 && !/\s/.test(prev2)) {
    addOpt('lb2', `排除前 2 字「${prev2}」（更窄范围）`, `(?<!${escapeRegExp(prev2)})${targetBr}`);
  }
  if (next1 && !/\s/.test(next1)) {
    addOpt('la1', `排除后 1 字「${next1}」（防“${matchedText}${next1}”误杀）`, `${targetBr}(?!${escapeRegExp(next1)})`);
  }
  if (next2 && next2.length === 2 && !/\s/.test(next2)) {
    addOpt('la2', `排除后 2 字「${next2}」（更窄范围）`, `${targetBr}(?!${escapeRegExp(next2)})`);
  }
  if (prev1 && next1 && !/\s/.test(prev1 + next1)) {
    addOpt('both', `同时限定前后字「${prev1}…${next1}」`, `(?<!${escapeRegExp(prev1)})${targetBr}(?!${escapeRegExp(next1)})`);
  }
  return options;
}

function insertPrefixIntoBranch(branch, prefixPattern) {
  // 若分支以负向/正向后顾开头，将可选前缀放在后顾断言之后，避免破坏语法
  const lb = /^((?:\(\?<[=!][^)]*\))+)/.exec(branch);
  if (lb) {
    return `${lb[1]}${prefixPattern}${branch.slice(lb[1].length)}`;
  }
  return `${prefixPattern}${branch}`;
}

function insertSuffixIntoBranch(branch, suffixPattern) {
  const la = /((?:\(\?[=!][^)]*\))+)$/.exec(branch);
  if (la) {
    return `${branch.slice(0, branch.length - la[1].length)}${suffixPattern}${la[1]}`;
  }
  return `${branch}${suffixPattern}`;
}

function buildAdjacentSourceSuggestions(oldPart, newPart, ctxBefore, ctxAfter, rules) {
  if (!oldPart || newPart !== '' || oldPart.length > 2 || !/^[\u4e00-\u9fa5A-Za-z0-9]+$/.test(oldPart)) {
    return [];
  }
  const esc = escapeRegExp(oldPart);
  const optPat = oldPart.length === 1 ? `${esc}?` : `(?:${esc})?`;
  const results = [];
  const seen = new Set();

  for (const r of rules) {
    if (!r.replaceString) continue;
    let side = null;
    if (ctxAfter.startsWith(r.replaceString)) side = 'before';
    else if (ctxBefore.endsWith(r.replaceString)) side = 'after';
    if (!side) continue;

    const parsed = parseRulePattern(r.findRegex, true);
    if (!parsed.ok) continue;
    const inner = stripBalancedOuterGroup(parsed.source);
    const branches = splitTopLevelBranches(inner);
    if (branches.length === 0 || branches.length > 20) continue;

    const nextBranches = branches.map(br => {
      const trimmed = br.trim();
      if (side === 'before') {
        if (trimmed.startsWith(optPat) || trimmed.startsWith(esc)) return trimmed;
        return insertPrefixIntoBranch(trimmed, optPat);
      }
      if (trimmed.endsWith(optPat) || trimmed.endsWith(esc)) return trimmed;
      return insertSuffixIntoBranch(trimmed, optPat);
    });

    const nextFindRegex = `/${nextBranches.join('|')}/${parsed.flags}`;
    if (nextFindRegex === r.findRegex || seen.has(`${r.name}\0${nextFindRegex}`)) continue;
    const check = parseRulePattern(nextFindRegex, true);
    if (!check.ok) continue;

    seen.add(`${r.name}\0${nextFindRegex}`);
    const combinedDisplay = side === 'before' ? `${oldPart}${r.replaceString}` : `${r.replaceString}${oldPart}`;
    results.push({
      ruleName: r.name,
      side,
      replaceString: r.replaceString,
      combinedDisplay,
      label:
        side === 'before'
          ? `源头治本：升级「${r.name}」吸收前缀「${oldPart}」（防拼出“${combinedDisplay}”）`
          : `源头治本：升级「${r.name}」吸收后缀「${oldPart}」（防拼出“${combinedDisplay}”）`,
      nextFindRegex
    });
  }
  return results;
}

/**
 * 针对未命中现有内置规则的差异，自动结合上下文生成带防误杀约束的自定义规则候选。
 * 铁律：当 oldPart 为单字或 newPart 为空（删字）时，绝不生成裸单字/裸删空规则。
 */
export function buildContextualNewRuleSuggestions(oldPart, newPart, ctxBefore, ctxAfter, rules = []) {
  if (!oldPart || oldPart === newPart) return [];

  const mistWindow = ctxBefore + oldPart + ctxAfter;
  const expWindow = ctxBefore + newPart + ctxAfter;
  const requiresContext = oldPart.length <= 1 || newPart === '';

  const nearPrev2 = (/[\u4e00-\u9fa5A-Za-z0-9]{1,2}$/.exec(ctxBefore) || [''])[0];
  const nearPrev1 = nearPrev2.slice(-1);
  let nearNext2 = (/^[\u4e00-\u9fa5A-Za-z0-9]{1,2}/.exec(ctxAfter) || [''])[0];
  const nearNext1 = nearNext2.slice(0, 1);

  // 若紧跟在后面的是某条内置规则的更长替换词，保留完整词作为后锚点
  for (const r of rules) {
    if (r.replaceString && r.replaceString.length > nearNext2.length && r.replaceString.length <= 4 && ctxAfter.startsWith(r.replaceString)) {
      nearNext2 = r.replaceString;
    }
  }

  const suggestions = [];
  const seen = new Set();

  const addCand = ({ id, label, name, find, replace, isRegex }) => {
    const key = `${isRegex ? 'R' : 'T'}\0${find}\0${replace}`;
    if (seen.has(key)) return;
    const parsed = parseRulePattern(find, isRegex);
    if (!parsed.ok) return;
    parsed.re.lastIndex = 0;
    const out = mistWindow.replace(parsed.re, replace);
    if (out !== expWindow) return;
    seen.add(key);
    suggestions.push({ id, label, name, find, replace, isRegex });
  };

  const escOld = escapeRegExp(oldPart);
  const weakParticles = new Set(['的', '了', '着', '在', '是', '也', '就', '都', '还', '很', '把', '被']);

  // 1. 优先后向整词绑定（如 老 + 老板 -> 老老板 → 老板，叠字/修饰词场景零误杀）
  if (nearNext2) {
    const wholeFind = `${oldPart}${nearNext2}`;
    const wholeRep = `${newPart}${nearNext2}`;
    addCand({
      id: 'whole-after',
      label: `推荐 · 整词定向替换（防误杀其他「${oldPart}」）：${wholeFind} → ${wholeRep || '空'}`,
      name: `${wholeFind}→${wholeRep || '空'}`,
      find: wholeFind,
      replace: wholeRep,
      isRegex: false
    });
    addCand({
      id: 'lookahead',
      label: `环视限定（仅当紧接「${nearNext2}」时生效）`,
      name: `仅「${nearNext2}」前：${oldPart}→${newPart || '空'}`,
      find: `/${escOld}(?=${escapeRegExp(nearNext2)})/g`,
      replace: newPart,
      isRegex: true
    });
  }

  // 2. 前向整词绑定与正向后顾（避开纯虚词结尾，或在无后向锚点时兜底）
  if (nearPrev2 && (!weakParticles.has(nearPrev1) || !nearNext2)) {
    const wholeFind = `${nearPrev2}${oldPart}`;
    const wholeRep = `${nearPrev2}${newPart}`;
    addCand({
      id: 'whole-before',
      label: `前向整词绑定：${wholeFind} → ${wholeRep || '空'}`,
      name: `${wholeFind}→${wholeRep || '空'}`,
      find: wholeFind,
      replace: wholeRep,
      isRegex: false
    });
    addCand({
      id: 'lookbehind',
      label: `环视限定（仅当紧跟「${nearPrev2}」后生效）`,
      name: `仅「${nearPrev2}」后：${oldPart}→${newPart || '空'}`,
      find: `/(?<=${escapeRegExp(nearPrev2)})${escOld}/g`,
      replace: newPart,
      isRegex: true
    });
  }

  // 3. 双边最窄约束（前后各 1 字）
  if (nearPrev1 && nearNext1) {
    addCand({
      id: 'both-lookaround',
      label: `最窄双边环视（仅「${nearPrev1}…${nearNext1}」之间生效）`,
      name: `「${nearPrev1}${oldPart}${nearNext1}」局部修正`,
      find: `/(?<=${escapeRegExp(nearPrev1)})${escOld}(?=${escapeRegExp(nearNext1)})/g`,
      replace: newPart,
      isRegex: true
    });
  }

  // 4. 仅当非单字且非删空时，才允许直接整词替换（例如新发现的双字古风词）
  if (!requiresContext) {
    addCand({
      id: 'direct-word',
      label: `全局替换整词：${oldPart} → ${newPart}`,
      name: `${oldPart}→${newPart}`,
      find: oldPart,
      replace: newPart,
      isRegex: false
    });
  }

  return suggestions;
}

/**
 * 对比“误杀后的正文”与“用户修正后的期望正文”，定位命中规则并产出排除环视补丁、
 * 源头拼接治本建议及带安全上下文约束的新规则建议。
 */
export function analyzeMistakeDiff(mistakenText, expectedText, userConfig = DEFAULT_CONFIG) {
  if (!mistakenText || !expectedText || mistakenText === expectedText) {
    return { hunks: [] };
  }
  // 找公共前后缀定位差异区间
  let prefix = 0;
  const minLen = Math.min(mistakenText.length, expectedText.length);
  while (prefix < minLen && mistakenText[prefix] === expectedText[prefix]) prefix++;
  let suffix = 0;
  while (
    suffix < minLen - prefix &&
    mistakenText[mistakenText.length - 1 - suffix] === expectedText[expectedText.length - 1 - suffix]
  ) {
    suffix++;
  }

  let oldPart = mistakenText.slice(prefix, mistakenText.length - suffix);
  const newPart = expectedText.slice(prefix, expectedText.length - suffix);
  // 若用户删除了叠字中的一个（如“老老板→老板”），公共前缀会贪心吃掉前一个相同字导致错位，向左对齐到叠字首位
  if (newPart === '' && oldPart.length > 0) {
    while (prefix >= oldPart.length && mistakenText.slice(prefix - oldPart.length, prefix) === oldPart) {
      prefix -= oldPart.length;
      suffix += oldPart.length;
    }
    oldPart = mistakenText.slice(prefix, mistakenText.length - suffix);
  }
  const ctxBefore = expectedText.slice(Math.max(0, prefix - 10), prefix);
  const ctxAfter = expectedText.slice(expectedText.length - suffix, Math.min(expectedText.length, expectedText.length - suffix + 10));
  const fullWindow = ctxBefore + newPart + ctxAfter;
  const partStart = ctxBefore.length;
  const partEnd = partStart + newPart.length;

  const rules = getEffectiveBuiltinList(userConfig);
  const hitRules = [];
  if (newPart) {
    for (const r of rules) {
      r.re.lastIndex = 0;
      let m;
      while ((m = r.re.exec(fullWindow)) !== null) {
        if (m[0] === '') {
          r.re.lastIndex++;
          continue;
        }
        const mStart = m.index;
        const mEnd = m.index + m[0].length;
        if (mEnd > partStart && mStart < partEnd) {
          const beforeSlice = fullWindow.slice(0, mStart);
          const afterSlice = fullWindow.slice(mEnd);
          const suggestions = buildExclusionPatchOptions(r, m[0], beforeSlice, afterSlice);
          hitRules.push({
            ruleName: r.name,
            file: r.file,
            findRegex: r.findRegex,
            replaceString: r.replaceString,
            matchedText: m[0],
            whitelistCandidate: `${beforeSlice.slice(-1)}${m[0]}${afterSlice.slice(0, 1)}`.trim() || m[0],
            suggestions
          });
          break;
        }
      }
    }
  }

  const adjacentSourceRules = buildAdjacentSourceSuggestions(oldPart, newPart, ctxBefore, ctxAfter, rules);
  const newRuleSuggestions = buildContextualNewRuleSuggestions(oldPart, newPart, ctxBefore, ctxAfter, rules);

  return {
    hunks: [
      {
        oldPart,
        newPart,
        ctxBefore,
        ctxAfter,
        hitRules,
        adjacentSourceRules,
        newRuleSuggestions
      }
    ]
  };
}

function lcsDiffTokens(aTokens, bTokens) {
  const n = aTokens.length;
  const m = bTokens.length;
  if (n === 0 && m === 0) return [];
  if (n === 0) return [{ type: 'ins', text: bTokens.join('') }];
  if (m === 0) return [{ type: 'del', text: aTokens.join('') }];

  const stride = m + 1;
  const dp = new Int32Array((n + 1) * stride);
  for (let i = n - 1; i >= 0; i--) {
    const row = i * stride;
    const nextRow = (i + 1) * stride;
    for (let j = m - 1; j >= 0; j--) {
      if (aTokens[i] === bTokens[j]) {
        dp[row + j] = dp[nextRow + j + 1] + 1;
      } else {
        const down = dp[nextRow + j];
        const right = dp[row + j + 1];
        dp[row + j] = down >= right ? down : right;
      }
    }
  }

  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (aTokens[i] === bTokens[j]) {
      ops.push({ type: 'same', text: aTokens[i] });
      i++;
      j++;
    } else if (dp[(i + 1) * stride + j] >= dp[i * stride + j + 1]) {
      ops.push({ type: 'del', text: aTokens[i] });
      i++;
    } else {
      ops.push({ type: 'ins', text: bTokens[j] });
      j++;
    }
  }
  while (i < n) ops.push({ type: 'del', text: aTokens[i++] });
  while (j < m) ops.push({ type: 'ins', text: bTokens[j++] });
  return ops;
}

/**
 * Patience / 锚点分治 Diff：先用唯一公共 token 的 LIS 锚点切碎任意长度数组，
 * 再对极小差异区间做精确 LCS，彻底避免长文本退化为“全文删除 + 全文新增”。
 */
function patienceDiffTokens(aTokens, bTokens, depth = 0) {
  let aStart = 0;
  let aEnd = aTokens.length;
  let bStart = 0;
  let bEnd = bTokens.length;

  const head = [];
  while (aStart < aEnd && bStart < bEnd && aTokens[aStart] === bTokens[bStart]) {
    head.push({ type: 'same', text: aTokens[aStart] });
    aStart++;
    bStart++;
  }
  const tail = [];
  while (aStart < aEnd && bStart < bEnd && aTokens[aEnd - 1] === bTokens[bEnd - 1]) {
    tail.push({ type: 'same', text: aTokens[aEnd - 1] });
    aEnd--;
    bEnd--;
  }
  tail.reverse();

  const subA = aTokens.slice(aStart, aEnd);
  const subB = bTokens.slice(bStart, bEnd);
  if (subA.length === 0 && subB.length === 0) return [...head, ...tail];
  if (subA.length === 0) return [...head, { type: 'ins', text: subB.join('') }, ...tail];
  if (subB.length === 0) return [...head, { type: 'del', text: subA.join('') }, ...tail];

  if (subA.length * subB.length <= 40000) {
    return [...head, ...lcsDiffTokens(subA, subB), ...tail];
  }

  // 1. 寻找两边均恰好出现 1 次的唯一锚点，并求其 LIS
  const countA = new Map();
  const idxA = new Map();
  for (let i = 0; i < subA.length; i++) {
    const t = subA[i];
    countA.set(t, (countA.get(t) || 0) + 1);
    idxA.set(t, i);
  }
  const countB = new Map();
  const idxB = new Map();
  for (let j = 0; j < subB.length; j++) {
    const t = subB[j];
    countB.set(t, (countB.get(t) || 0) + 1);
    idxB.set(t, j);
  }

  const pairs = [];
  for (let i = 0; i < subA.length; i++) {
    const t = subA[i];
    if (countA.get(t) === 1 && countB.get(t) === 1) {
      pairs.push([i, idxB.get(t)]);
    }
  }

  let anchors = [];
  if (pairs.length > 0) {
    // O(K log K) 最长递增子序列（按 bIdx 递增）
    const piles = [];
    const pilePairIdx = [];
    const prevIdx = new Int32Array(pairs.length).fill(-1);
    for (let k = 0; k < pairs.length; k++) {
      const bPos = pairs[k][1];
      let lo = 0;
      let hi = piles.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (piles[mid] < bPos) lo = mid + 1;
        else hi = mid;
      }
      piles[lo] = bPos;
      pilePairIdx[lo] = k;
      if (lo > 0) prevIdx[k] = pilePairIdx[lo - 1];
    }
    let cur = pilePairIdx[pilePairIdx.length - 1];
    while (cur !== -1) {
      anchors.push(pairs[cur]);
      cur = prevIdx[cur];
    }
    anchors.reverse();
  } else if (depth < 12) {
    // 无唯一锚点时，在中段附近找一个公共 token 二分切开
    const posInB = new Map();
    for (let j = 0; j < subB.length; j++) {
      if (!posInB.has(subB[j])) posInB.set(subB[j], j);
    }
    const midA = subA.length >>> 1;
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < subA.length; i++) {
      const j = posInB.get(subA[i]);
      if (j !== undefined) {
        const dist = Math.abs(i - midA) + Math.abs(j - (subB.length >>> 1));
        if (dist < bestDist) {
          bestDist = dist;
          best = [i, j];
        }
      }
    }
    if (best) anchors = [best];
  }

  if (anchors.length === 0) {
    return [...head, { type: 'del', text: subA.join('') }, { type: 'ins', text: subB.join('') }, ...tail];
  }

  const midOut = [];
  let prevA = 0;
  let prevB = 0;
  for (const [ai, bj] of anchors) {
    if (ai > prevA || bj > prevB) {
      midOut.push(...patienceDiffTokens(subA.slice(prevA, ai), subB.slice(prevB, bj), depth + 1));
    }
    midOut.push({ type: 'same', text: subA[ai] });
    prevA = ai + 1;
    prevB = bj + 1;
  }
  if (prevA < subA.length || prevB < subB.length) {
    midOut.push(...patienceDiffTokens(subA.slice(prevA), subB.slice(prevB), depth + 1));
  }
  return [...head, ...midOut, ...tail];
}

function diffShortStrings(a, b) {
  if (a === b) return a ? [{ type: 'same', text: a }] : [];
  let prefix = 0;
  const minLen = Math.min(a.length, b.length);
  while (prefix < minLen && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (suffix < minLen - prefix && a[a.length - 1 - suffix] === b[b.length - 1 - suffix]) suffix++;

  const out = [];
  if (prefix > 0) out.push({ type: 'same', text: a.slice(0, prefix) });
  const midA = a.slice(prefix, a.length - suffix);
  const midB = b.slice(prefix, b.length - suffix);
  if (midA || midB) {
    if (midA.length * midB.length <= 40000) {
      out.push(...lcsDiffTokens([...midA], [...midB]));
    } else {
      // 超长段落按标点/标签/空白切分为子句后走 Patience 分治，再对真正有差异的短片段跑字符级 Diff
      const splitRe = /(<\/?[^>\n]+>|[。！？；，、：…\n\r\t ]+)/;
      const aParts = midA.split(splitRe).filter(Boolean);
      const bParts = midB.split(splitRe).filter(Boolean);
      const coarse = patienceDiffTokens(aParts, bParts);
      // 合并相邻同类 coarse 块，再对成对的 del+ins 下钻做字符级精确 Diff
      const mergedCoarse = [];
      for (const op of coarse) {
        if (!op.text) continue;
        const prev = mergedCoarse[mergedCoarse.length - 1];
        if (prev && prev.type === op.type) prev.text += op.text;
        else mergedCoarse.push({ type: op.type, text: op.text });
      }
      for (let k = 0; k < mergedCoarse.length; k++) {
        if (mergedCoarse[k].type === 'del' && mergedCoarse[k + 1] && mergedCoarse[k + 1].type === 'ins') {
          out.push(...patienceDiffTokens([...mergedCoarse[k].text], [...mergedCoarse[k + 1].text]));
          k++;
        } else {
          out.push(mergedCoarse[k]);
        }
      }
    }
  }
  if (suffix > 0) out.push({ type: 'same', text: a.slice(a.length - suffix) });
  return out;
}

/**
 * 计算 Git 风格内联红绿 Diff 分片（支持任意长度长文与多行 XML/HTML，绝不退化为全文红绿）。
 * 返回数组元素：{ type: 'same' | 'replace' | 'del' | 'ins', text?, oldText?, newText?, oldStart, oldEnd, newStart, newEnd }
 */
export function buildInlineDiffSegments(beforeText, afterText) {
  const a = String(beforeText ?? '');
  const b = String(afterText ?? '');
  if (a === b) {
    return a ? [{ type: 'same', text: a, oldStart: 0, oldEnd: a.length, newStart: 0, newEnd: b.length }] : [];
  }

  // 先按行做 Patience 分治对齐（无论是否增删换行，未改动行瞬间精准跳过）
  const splitLinesKeep = s => {
    const arr = s.split('\n');
    return arr.map((line, i) => (i < arr.length - 1 ? line + '\n' : line));
  };
  const lineOps = patienceDiffTokens(splitLinesKeep(a), splitLinesKeep(b));
  const mergedLineOps = [];
  for (const op of lineOps) {
    if (!op.text) continue;
    const prev = mergedLineOps[mergedLineOps.length - 1];
    if (prev && prev.type === op.type) prev.text += op.text;
    else mergedLineOps.push({ type: op.type, text: op.text });
  }

  const rawOps = [];
  for (let i = 0; i < mergedLineOps.length; i++) {
    const cur = mergedLineOps[i];
    if (cur.type === 'del' && mergedLineOps[i + 1] && mergedLineOps[i + 1].type === 'ins') {
      rawOps.push(...diffShortStrings(cur.text, mergedLineOps[i + 1].text));
      i++;
    } else {
      rawOps.push(cur);
    }
  }

  // 合并相邻同类操作
  const coalesced = [];
  for (const op of rawOps) {
    if (!op.text) continue;
    const prev = coalesced[coalesced.length - 1];
    if (prev && prev.type === op.type) {
      prev.text += op.text;
    } else {
      coalesced.push({ type: op.type, text: op.text });
    }
  }

  // 中文词级微合并：把“识海→意识 / 术法→法术”这类被单字拆碎的 ins/del + 1字same + del/ins 合并为完整替换块
  const normalized = [];
  for (let i = 0; i < coalesced.length; i++) {
    const aOp = coalesced[i];
    const bOp = coalesced[i + 1];
    const cOp = coalesced[i + 2];
    if (
      bOp &&
      cOp &&
      bOp.type === 'same' &&
      bOp.text.length === 1 &&
      !/[\s，。！？；：、,.!?;:()（）\[\]【】<>《》"“”'‘’]/.test(bOp.text) &&
      ((aOp.type === 'del' && cOp.type === 'ins') || (aOp.type === 'ins' && cOp.type === 'del'))
    ) {
      const oldText = aOp.type === 'del' ? aOp.text + bOp.text : bOp.text + cOp.text;
      const newText = aOp.type === 'ins' ? aOp.text + bOp.text : bOp.text + cOp.text;
      normalized.push({ type: 'del', text: oldText });
      normalized.push({ type: 'ins', text: newText });
      i += 2;
      continue;
    }
    normalized.push(aOp);
  }

  // 二次合并可能相邻的同类 del/ins
  const finalOps = [];
  for (const op of normalized) {
    const prev = finalOps[finalOps.length - 1];
    if (prev && prev.type === op.type) prev.text += op.text;
    else finalOps.push({ type: op.type, text: op.text });
  }

  const segments = [];
  let oldPos = 0;
  let newPos = 0;
  for (let i = 0; i < finalOps.length; i++) {
    const cur = finalOps[i];
    if (cur.type === 'same') {
      const len = cur.text.length;
      segments.push({ type: 'same', text: cur.text, oldStart: oldPos, oldEnd: oldPos + len, newStart: newPos, newEnd: newPos + len });
      oldPos += len;
      newPos += len;
    } else if (cur.type === 'del' && finalOps[i + 1] && finalOps[i + 1].type === 'ins') {
      const next = finalOps[i + 1];
      segments.push({
        type: 'replace',
        oldText: cur.text,
        newText: next.text,
        oldStart: oldPos,
        oldEnd: oldPos + cur.text.length,
        newStart: newPos,
        newEnd: newPos + next.text.length
      });
      oldPos += cur.text.length;
      newPos += next.text.length;
      i++;
    } else if (cur.type === 'ins' && finalOps[i + 1] && finalOps[i + 1].type === 'del') {
      const next = finalOps[i + 1];
      segments.push({
        type: 'replace',
        oldText: next.text,
        newText: cur.text,
        oldStart: oldPos,
        oldEnd: oldPos + next.text.length,
        newStart: newPos,
        newEnd: newPos + cur.text.length
      });
      oldPos += next.text.length;
      newPos += cur.text.length;
      i++;
    } else if (cur.type === 'del') {
      segments.push({
        type: 'del',
        oldText: cur.text,
        newText: '',
        oldStart: oldPos,
        oldEnd: oldPos + cur.text.length,
        newStart: newPos,
        newEnd: newPos
      });
      oldPos += cur.text.length;
    } else if (cur.type === 'ins') {
      segments.push({
        type: 'ins',
        oldText: '',
        newText: cur.text,
        oldStart: oldPos,
        oldEnd: oldPos,
        newStart: newPos,
        newEnd: newPos + cur.text.length
      });
      newPos += cur.text.length;
    }
  }
  return segments;
}

// ===========================================================================
// 存储、版本号规范与远端规则库差异检查（静默红点更新机制）
// ===========================================================================

function resolveTopSameOriginWindow() {
  if (typeof window === 'undefined') return null;
  let cur = window;
  for (let i = 0; i < 16; i++) {
    try {
      const next = cur.parent;
      if (!next || next === cur) break;
      if (!next.document) break;
      cur = next;
    } catch {
      break;
    }
  }
  return cur;
}

function getStorage(customEnv = null) {
  if (customEnv && customEnv.localStorage) return customEnv.localStorage;
  const topWin = resolveTopSameOriginWindow();
  const candidates = topWin && topWin !== window ? [topWin, window] : (typeof window !== 'undefined' ? [window] : []);
  for (const w of candidates) {
    try {
      if (w && w.localStorage) return w.localStorage;
    } catch {
      // 跨域或隐私模式回退
    }
  }
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    return null;
  }
  return null;
}

function getSessionStorage() {
  const topWin = resolveTopSameOriginWindow();
  const candidates = topWin && topWin !== window ? [topWin, window] : (typeof window !== 'undefined' ? [window] : []);
  for (const w of candidates) {
    try {
      if (w && w.sessionStorage) return w.sessionStorage;
    } catch {
      // 跨域或隐私模式回退
    }
  }
  try {
    if (typeof sessionStorage !== 'undefined') return sessionStorage;
  } catch {
    return null;
  }
  return null;
}

export function extractJsDelivrHost(url) {
  if (typeof url !== 'string') return null;
  const m = /^(?:https?:)?\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.jsdelivr\.net)\/gh\//i.exec(url.trim());
  return m ? m[1].toLowerCase() : null;
}

function loadPreferredCdnHost(storage = null) {
  const store = storage || getStorage();
  if (!store) return null;
  try {
    const host = String(store.getItem(CDN_HOST_CACHE_KEY) || '').trim().toLowerCase();
    return JSDELIVR_CDN_HOSTS.includes(host) ? host : null;
  } catch {
    return null;
  }
}

function rememberPreferredCdnHost(url, storage = null) {
  const host = extractJsDelivrHost(url);
  if (!host || !JSDELIVR_CDN_HOSTS.includes(host)) return;
  const store = storage || getStorage();
  if (!store) return;
  try {
    store.setItem(CDN_HOST_CACHE_KEY, host);
  } catch {
    // ignore
  }
}

/**
 * 构建国内四节点 jsDelivr 轮询 + GitHub Raw 兜底候选列表：
 * - 优先使用上次实测成功的 jsDelivr 节点（记于 localStorage），不被默认硬编码 primaryUrl 抢位；
 * - 可变分支 @main 严格跳过 gcore.jsdelivr.net（规避陈年边缘缓存）。
 */
export function buildCdnCandidateUrls(
  relPath,
  ref = 'main',
  { repo = VERSION_REPO, preferredHost = null, primaryUrl = null } = {}
) {
  const safeRef = String(ref || 'main').trim() || 'main';
  const cleanRel = String(relPath || '').replace(/^\/+/, '');
  const isMain = safeRef === 'main';
  const baseHosts = isMain
    ? ['cdn.jsdelivr.net', 'testingcf.jsdelivr.net', 'fastly.jsdelivr.net']
    : [...JSDELIVR_CDN_HOSTS];

  const normPref = typeof preferredHost === 'string' ? preferredHost.trim().toLowerCase() : '';
  const hasValidPref = Boolean(normPref && baseHosts.includes(normPref));

  const normalizeOriginCase = raw =>
    String(raw || '')
      .trim()
      .replace(/[?#].*$/, '')
      .replace(/^\/\//, 'https://')
      .replace(/^(https?:\/\/[^/]+)/i, m => m.toLowerCase());

  const urls = [];
  const pushUnique = u => {
    if (u && !urls.includes(u)) urls.push(u);
  };

  // 1) 若存在合法的已记忆最快节点，始终排在第一位
  if (hasValidPref) {
    pushUnique(`https://${normPref}/gh/${repo}@${safeRef}/${cleanRel}`);
  }

  // 2) 再接 primaryUrl（校验 @main 不得走 gcore，且若为 jsDelivr 则仅在指向当前 repo@safeRef 时准入）
  if (typeof primaryUrl === 'string' && primaryUrl.trim()) {
    const pUrl = normalizeOriginCase(primaryUrl);
    const pHost = extractJsDelivrHost(pUrl);
    const matchesTargetRef = pUrl.includes(`/gh/${repo}@${safeRef}/`);
    if (pHost) {
      if ((!isMain || pHost !== 'gcore.jsdelivr.net') && matchesTargetRef) {
        pushUnique(pUrl);
      }
    } else if (!isMain || !/gcore\.jsdelivr\.net/i.test(pUrl)) {
      pushUnique(pUrl);
    }
  }

  // 3) 依次补齐其余 jsDelivr 节点与 GitHub Raw 兜底
  for (const h of baseHosts) {
    pushUnique(`https://${h}/gh/${repo}@${safeRef}/${cleanRel}`);
  }
  pushUnique(`https://raw.githubusercontent.com/${repo}/${safeRef}/${cleanRel}`);
  return urls;
}

function loadConfigDetailed(storage = null) {
  const store = storage || getStorage();
  if (!store) {
    return { config: normalizeConfig(DEFAULT_CONFIG), raw: null, ok: false, reason: 'no-storage' };
  }
  let raw = null;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch (e) {
    return {
      config: normalizeConfig(DEFAULT_CONFIG),
      raw: null,
      ok: false,
      reason: 'read-error',
      error: e && e.message ? e.message : String(e)
    };
  }
  if (!raw) {
    return { config: normalizeConfig(DEFAULT_CONFIG), raw: null, ok: true, reason: 'empty' };
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('config payload is not an object');
    }
    return { config: normalizeConfig(parsed), raw, ok: true, reason: 'loaded' };
  } catch (e) {
    // 仅在读到非空内容但解析或结构校验失败时备份损坏原串，避免瞬时读错误覆盖
    try {
      store.setItem(STORAGE_CORRUPT_BACKUP_KEY, raw);
    } catch {
      // ignore
    }
    return {
      config: normalizeConfig(DEFAULT_CONFIG),
      raw: null,
      ok: false,
      reason: 'parse-error',
      error: e && e.message ? e.message : String(e)
    };
  }
}

function loadConfig(storage = null) {
  return loadConfigDetailed(storage).config;
}

function saveConfigDetailed(cfg, storage = null) {
  const normalized = normalizeConfig(cfg);
  const store = storage || getStorage();
  if (!store) {
    return { config: normalized, raw: null, saved: false, reason: 'no-storage', error: '当前环境无可用 localStorage' };
  }
  const serialized = JSON.stringify(normalized);
  try {
    store.setItem(STORAGE_KEY, serialized);
    return { config: normalized, raw: serialized, saved: true, reason: 'ok', error: null };
  } catch (e) {
    return {
      config: normalized,
      raw: null,
      saved: false,
      reason: 'write-error',
      error: e && e.message ? e.message : String(e)
    };
  }
}

function saveConfig(cfg, storage = null) {
  return saveConfigDetailed(cfg, storage).config;
}

export function parseSemver(raw) {
  const s = String(raw || '').trim();
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/.exec(s);
  if (!m) return null;
  const prerelease = m[4] || '';
  const build = m[5] || '';
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease,
    build,
    isPostDev: Boolean(!prerelease && build && /^dev(?:\.|$)/i.test(build)),
    normalized: `v${Number(m[1])}.${Number(m[2])}.${Number(m[3])}${prerelease ? '-' + prerelease : ''}${build ? '+' + build : ''}`
  };
}

export function compareSemver(a, b) {
  const pa = typeof a === 'string' ? parseSemver(a) : a;
  const pb = typeof b === 'string' ? parseSemver(b) : b;
  if (!pa && !pb) return 0;
  if (!pa) return -1;
  if (!pb) return 1;
  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;
  if (pa.prerelease !== pb.prerelease) {
    if (!pa.prerelease) return 1;
    if (!pb.prerelease) return -1;
    return pa.prerelease.localeCompare(pb.prerelease) > 0 ? 1 : -1;
  }
  if (!pa.prerelease && pa.isPostDev !== pb.isPostDev) {
    return pa.isPostDev ? 1 : -1;
  }
  return 0;
}

export function selectLatestTag(tags) {
  let best = null;
  for (const t of Array.isArray(tags) ? tags : []) {
    const p = parseSemver(t);
    if (!p || p.prerelease || p.build) continue;
    if (!best || compareSemver(p, best) > 0) best = p;
  }
  return best ? best.normalized : null;
}

function makeAntiArchaicUrlRegex(repo = VERSION_REPO) {
  const escapedRepo = escapeRegExp(repo);
  return new RegExp(
    `https:\\/\\/(?:(?:[a-z0-9-]+\\.)?jsdelivr\\.net\\/gh\\/${escapedRepo}@([^\\s'"\`;/?#]+)|raw\\.githubusercontent\\.com\\/${escapedRepo}\\/(?:refs\\/(?:tags|heads)\\/)?([^\\s'"\`;/?#]+))\\/dist\\/anti-archaic\\.js(?:\\?[^\\s'"\`;)\\]}#]*)?`,
    'gi'
  );
}

/**
 * 筛选可安全写入宿主脚本 ES Module import 的地址（绝不把 text/plain + nosniff 的 raw.githubusercontent.com 持久化进脚本）。
 */
export function pickPersistableModuleUrl(verifiedUrl, fallbackUrl, targetRef = 'main', repo = VERSION_REPO) {
  const isJsDelivr = u =>
    typeof u === 'string' && /^https:\/\/(?:[a-z0-9-]+\.)?jsdelivr\.net\/gh\//i.test(u.trim());
  const stripQuery = u => String(u || '').trim().replace(/[?#].*$/, '');
  if (isJsDelivr(verifiedUrl)) return stripQuery(verifiedUrl);
  if (isJsDelivr(fallbackUrl)) return stripQuery(fallbackUrl);
  const safeRef = String(targetRef || 'main').trim() || 'main';
  const cdnHost = safeRef === 'main' ? 'cdn.jsdelivr.net' : 'gcore.jsdelivr.net';
  return `https://${cdnHost}/gh/${repo}@${safeRef}/dist/anti-archaic.js`;
}

/**
 * 安全改写酒馆脚本正文中的远程加载 URL（或完整内嵌源码），仅替换本仓库地址并严格保留其余代码/注释。
 */
export function rewriteScriptImportContent(
  content,
  nextUrl,
  { fullSource = null, onlyIfOlderThan = null, detectOnly = false, repo = VERSION_REPO } = {}
) {
  if (typeof content !== 'string' || !content || typeof nextUrl !== 'string' || !nextUrl) {
    return { changed: false, content: String(content ?? ''), mode: 'none', previousRefs: [] };
  }

  const targetSemver = onlyIfOlderThan ? parseSemver(onlyIfOlderThan) : null;
  if (onlyIfOlderThan && !targetSemver) {
    return { changed: false, content, mode: 'none', previousRefs: [] };
  }

  const previousRefs = [];

  // 优先识别完整内嵌源码（含史前无 SCRIPT_VERSION 老构建），避免文件顶部说明注释里的 @main URL 劫持正则导致误判为 URL 模式
  const inlineVerMatch = /\bexport\s+const\s+SCRIPT_VERSION\s*=\s*['"]([^'"]+)['"]/.exec(content);
  const isLegacyInlineBundle = !inlineVerMatch && /\bexport\s+const\s+RAW_RULES\s*=/.test(content);
  const isInlineBundle = Boolean(content.includes('__ANTI_ARCHAIC_HELPER__') && (inlineVerMatch || isLegacyInlineBundle));
  if (isInlineBundle) {
    const curVerStr = inlineVerMatch ? inlineVerMatch[1] : '';
    if (curVerStr) previousRefs.push(curVerStr);
    if (targetSemver && !isLegacyInlineBundle) {
      const curVer = parseSemver(curVerStr);
      if (!curVer || compareSemver(curVer, targetSemver) >= 0) {
        return { changed: false, content, mode: 'none', previousRefs };
      }
    }
    if (detectOnly) {
      return { changed: true, content, mode: 'inline', previousRefs };
    }
    if (typeof fullSource === 'string' && fullSource && content !== fullSource) {
      return { changed: true, content: fullSource, mode: 'inline', previousRefs };
    }
    return { changed: false, content, mode: 'none', previousRefs };
  }

  const urlRe = makeAntiArchaicUrlRegex(repo);
  let matchedAnyUrl = false;
  let urlChanged = false;

  const replaced = content.replace(urlRe, (fullUrl, jsdRef, rawRef) => {
    matchedAnyUrl = true;
    const ref = jsdRef || rawRef || '';
    if (ref) previousRefs.push(ref);
    if (targetSemver) {
      const refVer = parseSemver(ref);
      if (!refVer || refVer.prerelease || refVer.build || compareSemver(refVer, targetSemver) >= 0) {
        return fullUrl;
      }
    }
    if (fullUrl === nextUrl) return fullUrl;
    urlChanged = true;
    return nextUrl;
  });

  if (matchedAnyUrl) {
    return {
      changed: urlChanged && replaced !== content,
      content: urlChanged ? replaced : content,
      mode: urlChanged ? 'url' : 'none',
      previousRefs
    };
  }

  return { changed: false, content, mode: 'none', previousRefs };
}

/**
 * 递归查找并改写酒馆助手 ScriptTree 列表中的本脚本正文（支持文件夹嵌套、环路保护与可控精确 ID / 兜底匹配）。
 */
export function rewriteAntiArchaicInScriptTrees(
  trees,
  nextUrl,
  {
    scriptId = null,
    fallbackId = WRAPPER_SCRIPT_ID,
    fallbackName = BUTTON_NAME,
    fullSource = null,
    onlyIfOlderThan = null,
    detectOnly = false,
    allowFallback = true,
    repo = VERSION_REPO
  } = {}
) {
  if (!Array.isArray(trees) || !nextUrl) {
    return {
      changed: false,
      trees: Array.isArray(trees) ? trees : [],
      updatedCount: 0,
      matchedIds: [],
      matchedNodes: 0,
      modes: []
    };
  }

  const urlCheckRe = makeAntiArchaicUrlRegex(repo);
  const hasOurUrl = txt => {
    urlCheckRe.lastIndex = 0;
    return urlCheckRe.test(txt);
  };
  const hasOurMarker = txt => hasOurUrl(txt) || txt.includes('__ANTI_ARCHAIC_HELPER__');

  const runPass = exactIdOnly => {
    let changed = false;
    let updatedCount = 0;
    let matchedNodes = 0;
    const matchedIds = [];
    const modes = [];
    const visited = new WeakSet();

    const walkWithMeta = list => {
      if (!Array.isArray(list) || visited.has(list)) return { changed: false, list };
      visited.add(list);
      let localChanged = false;
      const nextList = list.map(node => {
        if (!node || typeof node !== 'object') return node;
        if (Array.isArray(node.scripts)) {
          if (visited.has(node)) return node;
          visited.add(node);
          const sub = walkWithMeta(node.scripts);
          if (!sub.changed) return node;
          localChanged = true;
          return { ...node, scripts: sub.list };
        }
        if (typeof node.content !== 'string') return node;

        const isMatch = exactIdOnly
          ? node.id === scriptId
          : node.enabled !== false &&
            (node.id === fallbackId ||
              (hasOurMarker(node.content) && (!fallbackName || node.name === fallbackName || hasOurUrl(node.content))));
        if (!isMatch) return node;
        matchedNodes++;

        const rw = rewriteScriptImportContent(node.content, nextUrl, {
          fullSource,
          onlyIfOlderThan,
          detectOnly,
          repo
        });
        if (!rw.changed) return node;
        localChanged = true;
        changed = true;
        updatedCount++;
        if (node.id) matchedIds.push(node.id);
        if (rw.mode && rw.mode !== 'none' && !modes.includes(rw.mode)) modes.push(rw.mode);
        return detectOnly ? node : { ...node, content: rw.content };
      });
      return { changed: localChanged, list: localChanged && !detectOnly ? nextList : list };
    };

    const walked = walkWithMeta(trees);
    return {
      changed,
      trees: walked.changed && !detectOnly ? walked.list : trees,
      updatedCount,
      matchedIds,
      matchedNodes,
      modes
    };
  };

  if (scriptId) {
    const exactRes = runPass(true);
    if (exactRes.matchedNodes > 0 || !allowFallback) {
      return exactRes;
    }
  }

  if (!allowFallback) {
    return { changed: false, trees, updatedCount: 0, matchedIds: [], matchedNodes: 0, modes: [] };
  }

  return runPass(false);
}

/**
 * 对比远端 `审核基线.json` 与当前内置规则集，精准计算新增、修改、删除及本地冲突明细。
 */
export function diffRemoteBaseline(remoteBaseline, userConfig = DEFAULT_CONFIG) {
  const remoteRules = remoteBaseline && remoteBaseline.rules && typeof remoteBaseline.rules === 'object'
    ? remoteBaseline.rules
    : null;
  if (!remoteRules) return null;

  const cfg = normalizeConfig(userConfig);
  const disabledSet = new Set(cfg.disabledRules);
  const added = [];
  const modified = [];
  const removed = [];

  for (const [file, r] of Object.entries(remoteRules)) {
    if (!r || typeof r !== 'object') continue;
    const local = BUILTIN_BY_FILE.get(file);
    if (!local) {
      added.push({
        file,
        scriptName: r.scriptName || file,
        findRegex: r.findRegex || '',
        replaceString: r.replaceString ?? ''
      });
    } else if (local.findRegex !== r.findRegex || local.replaceString !== (r.replaceString ?? '')) {
      const localConflict = Boolean(cfg.ruleOverrides[local.name] || disabledSet.has(local.name));
      modified.push({
        file,
        scriptName: local.name,
        oldFindRegex: local.findRegex,
        oldReplaceString: local.replaceString,
        newFindRegex: r.findRegex || '',
        newReplaceString: r.replaceString ?? '',
        localConflict
      });
    }
  }

  for (const local of COMPILED_RULES) {
    if (!Object.prototype.hasOwnProperty.call(remoteRules, local.file)) {
      removed.push({
        file: local.file,
        scriptName: local.name,
        findRegex: local.findRegex,
        replaceString: local.replaceString
      });
    }
  }

  return {
    remoteCount: Object.keys(remoteRules).length,
    localCount: COMPILED_RULES.length,
    added,
    modified,
    removed,
    hasRuleChanges: added.length > 0 || modified.length > 0 || removed.length > 0,
    conflictCount: modified.filter(m => m.localConflict).length
  };
}

export function validateHotReloadSource(sourceCode, currentVersion = SCRIPT_VERSION) {
  const code = typeof sourceCode === 'string' ? sourceCode : '';
  if (code.length < 1000 || !code.includes('initTavernHelper')) {
    return {
      ok: false,
      reason: 'invalid-source',
      message: '远端返回内容不是有效的酒馆助手脚本（可能命中错误页或截断），已拦截加载'
    };
  }
  const m = /export\s+const\s+SCRIPT_VERSION\s*=\s*['"]([^'"]+)['"]/.exec(code);
  if (!m) {
    return {
      ok: false,
      reason: 'missing-version',
      message: '远端脚本缺少版本标识（命中了 CDN 史前旧缓存），已自动拦截降级'
    };
  }
  const remoteVersion = m[1];
  if (compareSemver(remoteVersion, currentVersion) < 0) {
    return {
      ok: false,
      reason: 'downgrade',
      remoteVersion,
      message: `远端返回旧版本 ${remoteVersion}（低于当前 ${currentVersion}），已自动拦截降级`
    };
  }
  return { ok: true, remoteVersion };
}

export function evaluateUpdateState(
  currentVersion,
  tags,
  channel = 'github-tags',
  ruleDiff = null,
  resolvedMainRef = null
) {
  const cur = parseSemver(currentVersion);
  const latestVersion = selectLatestTag(tags);
  const repo = VERSION_REPO;
  const cmp = latestVersion ? compareSemver(latestVersion, cur) : -1;
  const hasTagUpdate = Boolean(latestVersion && cmp > 0);
  // 只有远端存在严格高于当前版本的正式 Tag 时才指向该 Tag，否则优先指向最新不可变 Commit SHA（回退 main）
  const safeMainRef =
    typeof resolvedMainRef === 'string' && /^[0-9a-f]{7,40}$/i.test(resolvedMainRef.trim())
      ? resolvedMainRef.trim().slice(0, 7)
      : 'main';
  const targetRef = hasTagUpdate ? latestVersion : safeMainRef;
  // gcore.jsdelivr.net 对 mutable 分支 @main 存在严重陈年边缘缓存，@main 回退走 cdn.jsdelivr.net，不可变 Tag/SHA 走 gcore
  const cdnHost = targetRef === 'main' ? 'cdn.jsdelivr.net' : 'gcore.jsdelivr.net';
  const moduleUrl = `https://${cdnHost}/gh/${repo}@${targetRef}/dist/anti-archaic.js`;
  const importSnippet = `import '${moduleUrl}'`;

  const hasRuleChanges = Boolean(ruleDiff && ruleDiff.hasRuleChanges);

  if (!latestVersion) {
    return {
      ok: true,
      channel,
      currentVersion: cur ? cur.normalized : String(currentVersion || 'unknown'),
      latestVersion: null,
      targetRef,
      hasUpdate: hasRuleChanges,
      status: hasRuleChanges ? 'rules-updated' : 'no-tags',
      message: hasRuleChanges
        ? `远端规则库有变动（+${ruleDiff.added.length} / ~${ruleDiff.modified.length} / -${ruleDiff.removed.length}）`
        : '远端尚未发布正式版本 Tag，且规则库与本地一致',
      moduleUrl,
      importSnippet,
      ruleDiff
    };
  }

  const hasUpdate = hasTagUpdate || hasRuleChanges;

  let status = 'latest';
  let message = '当前已是最新版本';
  if (hasTagUpdate) {
    status = 'update-available';
    message = `发现新版本 ${latestVersion}（当前 ${cur ? cur.normalized : currentVersion}）`;
  } else if (hasRuleChanges) {
    status = 'rules-updated';
    message = `主分支规则库有变动（+${ruleDiff.added.length} / ~${ruleDiff.modified.length} / -${ruleDiff.removed.length}）`;
  } else if (cmp < 0) {
    status = 'ahead';
    message = `当前版本领先于远端最新正式版 ${latestVersion}，规则库与主分支一致`;
  }

  return {
    ok: true,
    channel,
    currentVersion: cur ? cur.normalized : String(currentVersion || 'unknown'),
    latestVersion,
    targetRef,
    hasUpdate,
    status,
    message,
    moduleUrl,
    importSnippet,
    ruleDiff
  };
}

/**
 * 后台静默检查远端版本与规则增量：
 * 1) 查 GitHub Tags API（失败自动回退 jsDelivr 版本接口）；
 * 2) 同步拉取远端 `审核基线.json`（优先 jsDelivr，失败回退 GitHub Raw）计算新增/修改/删除条数与明细；
 * 3) 带 5 分钟本地缓存冷却。
 */
export async function checkForUpdates({
  force = false,
  currentVersion = SCRIPT_VERSION,
  repo = VERSION_REPO,
  userConfig = DEFAULT_CONFIG,
  fetchImpl = null,
  storage = null,
  now = Date.now()
} = {}) {
  const store = storage || getStorage();
  const curNorm = parseSemver(currentVersion)?.normalized || currentVersion;
  if (!force && store) {
    try {
      const rawCache = store.getItem(UPDATE_CACHE_KEY);
      if (rawCache) {
        const cached = JSON.parse(rawCache);
        if (
          cached &&
          typeof cached.checkedAt === 'number' &&
          now - cached.checkedAt < UPDATE_CACHE_TTL_MS &&
          cached.result &&
          cached.result.currentVersion === curNorm
        ) {
          return { ...cached.result, fromCache: true, checkedAt: cached.checkedAt };
        }
      }
    } catch {
      // ignore
    }
  }

  const doFetch = fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  if (!doFetch) {
    return {
      ok: false,
      channel: 'none',
      currentVersion: curNorm,
      latestVersion: null,
      hasUpdate: false,
      status: 'error',
      message: '当前运行环境不支持网络请求',
      ruleDiff: null,
      fromCache: false,
      checkedAt: now
    };
  }

  const fetchJson = async url => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;
    try {
      const res = await doFetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller ? controller.signal : undefined
      });
      if (!res || !res.ok) throw new Error(`HTTP ${res ? res.status : 'ERR'}`);
      return await res.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  let tags = null;
  let channel = '';
  let lastError = '';

  try {
    const ghData = await fetchJson(`https://api.github.com/repos/${repo}/tags?per_page=30`);
    if (Array.isArray(ghData)) {
      tags = ghData.map(x => x && x.name).filter(Boolean);
      channel = 'github-tags';
    }
  } catch (e) {
    lastError = e && e.message ? e.message : String(e);
  }

  if (!tags) {
    try {
      const jsdData = await fetchJson(`https://data.jsdelivr.com/v1/package/gh/${repo}`);
      if (jsdData && Array.isArray(jsdData.versions)) {
        tags = jsdData.versions.map(v => (typeof v === 'string' ? v : v && v.version)).filter(Boolean);
        channel = 'jsdelivr';
      }
    } catch (e) {
      lastError = `${lastError ? lastError + ' ; ' : ''}${e && e.message ? e.message : String(e)}`;
    }
  }

  if (!tags) {
    return {
      ok: false,
      channel: 'failed',
      currentVersion: curNorm,
      latestVersion: null,
      hasUpdate: false,
      status: 'error',
      message: `检查更新失败：${lastError || '网络不可达'}`,
      ruleDiff: null,
      fromCache: false,
      checkedAt: now
    };
  }

  // 拉取远端 审核基线.json 计算精确的新增/修改/删除规则数
  // 1) 若远端有严格更新的正式 Tag，使用不可变 Tag；
  // 2) 否则优先通过 GitHub Commits API 解析 main 最新不可变 Commit SHA，避开 gcore.jsdelivr.net 对 @main 的陈年脏缓存；
  // 3) 若无法解析 SHA 而回退 @main，跳过 gcore 改走 cdn.jsdelivr.net + GitHub Raw。
  const latestTag = selectLatestTag(tags);
  const curParsed = parseSemver(currentVersion);
  const hasTagUpdate = Boolean(latestTag && compareSemver(latestTag, curParsed) > 0);
  let resolvedMainRef = null;
  if (!hasTagUpdate) {
    try {
      const commitData = await fetchJson(`https://api.github.com/repos/${repo}/commits/main`);
      if (commitData && typeof commitData.sha === 'string' && /^[0-9a-f]{7,40}$/i.test(commitData.sha)) {
        resolvedMainRef = commitData.sha.slice(0, 7);
      }
    } catch {
      // GitHub API 不可达时静默回退 @main（走 cdn.jsdelivr.net / raw）
    }
  }
  const targetRef = hasTagUpdate ? latestTag : resolvedMainRef || 'main';
  const encodedFile = encodeURIComponent('审核基线.json');
  let remoteBaseline = null;
  const baselineUrls = buildCdnCandidateUrls(encodedFile, targetRef, {
    repo,
    preferredHost: loadPreferredCdnHost(store)
  });
  for (const url of baselineUrls) {
    try {
      const data = await fetchJson(url);
      if (data && data.rules && typeof data.rules === 'object') {
        remoteBaseline = data;
        rememberPreferredCdnHost(url, store);
        break;
      }
    } catch {
      // 回退下一源
    }
  }

  const ruleDiff = remoteBaseline ? diffRemoteBaseline(remoteBaseline, userConfig) : null;
  const result = {
    ...evaluateUpdateState(currentVersion, tags, channel, ruleDiff, resolvedMainRef),
    fromCache: false,
    checkedAt: now
  };

  if (store) {
    try {
      store.setItem(UPDATE_CACHE_KEY, JSON.stringify({ checkedAt: now, result }));
    } catch {
      // ignore
    }
  }
  return result;
}

function getUiDocument() {
  try {
    const topWin = resolveTopSameOriginWindow();
    if (topWin && topWin.document && (topWin.document.documentElement || topWin.document.body)) {
      return topWin.document;
    }
  } catch {
    // 跨域回退
  }
  if (typeof document !== 'undefined' && (document.documentElement || document.body)) return document;
  return null;
}

function triggerDownloadJson(doc, obj, filename) {
  const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
  const URLApi = win?.URL || (typeof URL !== 'undefined' ? URL : null);
  const BlobCtor = win?.Blob || (typeof Blob !== 'undefined' ? Blob : null);
  if (!URLApi || !BlobCtor) return false;
  const blob = new BlobCtor([JSON.stringify(obj, null, 2) + '\n'], { type: 'application/json' });
  const a = doc.createElement('a');
  a.href = URLApi.createObjectURL(blob);
  a.download = filename;
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => {
    try {
      URLApi.revokeObjectURL(a.href);
    } catch {
      // ignore
    }
  }, 1500);
  return true;
}

function resolveTavernEnv(customEnv = null) {
  if (customEnv) return customEnv;
  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  const topWin = resolveTopSameOriginWindow();
  const ancestorWins = [];
  if (typeof window !== 'undefined') {
    let cur = window;
    for (let i = 0; i < 16; i++) {
      try {
        const next = cur.parent;
        if (!next || next === cur) break;
        if (!next.document) break;
        ancestorWins.push(next);
        cur = next;
      } catch {
        break;
      }
    }
  }
  if (topWin && topWin !== window && !ancestorWins.includes(topWin)) {
    ancestorWins.push(topWin);
  }

  const pick = key => {
    if (g.TavernHelper && g.TavernHelper[key] !== undefined) return g.TavernHelper[key];
    if (g[key] !== undefined) return g[key];
    for (const w of ancestorWins) {
      try {
        if (w && w.TavernHelper && w.TavernHelper[key] !== undefined) return w.TavernHelper[key];
        if (w && w[key] !== undefined) return w[key];
      } catch {
        // ignore cross-origin
      }
    }
    return undefined;
  };
  const pickLocal = key => {
    if (g.TavernHelper && g.TavernHelper[key] !== undefined) return g.TavernHelper[key];
    if (g[key] !== undefined) return g[key];
    return undefined;
  };

  const eventOn = pick('eventOn');
  const eventRemoveListener = pick('eventRemoveListener');
  const tavern_events = pick('tavern_events');
  const getChatMessages = pick('getChatMessages');
  const setChatMessages = pick('setChatMessages');
  const getLastMessageId = pick('getLastMessageId');
  const getVariables = pick('getVariables');
  const replaceVariables = pick('replaceVariables');
  const updateVariablesWith = pick('updateVariablesWith');
  const Mvu = pick('Mvu');
  const waitGlobalInitialized = pick('waitGlobalInitialized');
  const getScriptId = pickLocal('getScriptId');
  const getIframeName = pickLocal('getIframeName');
  const getScriptTrees = pick('getScriptTrees');
  const replaceScriptTrees = pick('replaceScriptTrees');
  const updateScriptTreesWith = pick('updateScriptTreesWith');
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
    getVariables,
    replaceVariables,
    updateVariablesWith,
    Mvu,
    waitGlobalInitialized,
    getScriptId,
    getIframeName,
    getScriptTrees,
    replaceScriptTrees,
    updateScriptTreesWith,
    appendInexistentScriptButtons,
    getButtonEvent,
    eventOnButton,
    toastr
  };
}

function formatPairsPreview(details, maxItems = 4) {
  const uniq = [];
  const seen = new Set();
  for (const d of details || []) {
    const pair = `${d.from}→${d.to === '' ? '空' : d.to}`;
    if (!seen.has(pair)) {
      seen.add(pair);
      uniq.push(pair);
    }
  }
  const shown = uniq.slice(0, maxItems).join('、');
  return uniq.length > maxItems ? `${shown} 等${uniq.length}种` : shown;
}

/**
 * 初始化并挂载酒馆助手运行时（支持在测试中传入 mockEnv）。
 */
export function initTavernHelper(customEnv = null) {
  const env = resolveTavernEnv(customEnv);
  if (!env.hasTavernHelper) return null;

  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  let hostGlobal = null;
  if (!customEnv && typeof window !== 'undefined') {
    const topWin = resolveTopSameOriginWindow();
    if (topWin && topWin !== window) hostGlobal = topWin;
  }
  const destroyGlobalInstance = holder => {
    if (holder && holder[GLOBAL_KEY] && typeof holder[GLOBAL_KEY].destroy === 'function') {
      try {
        holder[GLOBAL_KEY].destroy();
      } catch {
        // ignore
      }
    }
  };
  if (!customEnv) {
    destroyGlobalInstance(g);
    if (hostGlobal && hostGlobal !== g) destroyGlobalInstance(hostGlobal);
    try {
      const staleDoc = getUiDocument();
      if (staleDoc && typeof staleDoc.querySelectorAll === 'function') {
        staleDoc.querySelectorAll(`#${PANEL_ID}`).forEach(el => el.remove());
      } else if (staleDoc && typeof staleDoc.getElementById === 'function') {
        const stalePanel = staleDoc.getElementById(PANEL_ID);
        if (stalePanel) stalePanel.remove();
      }
    } catch {
      // ignore
    }
  }

  const configStore = getStorage(customEnv);
  const initLoaded = loadConfigDetailed(configStore);
  let config = initLoaded.config;
  let lastConfigRaw = initLoaded.raw;
  let configLoadCorrupted = !initLoaded.ok && initLoaded.reason === 'parse-error';
  let activePanelSyncUi = null;

  const processingIds = new Set();
  const sanitizingKeys = new Set();
  const historyList = [];
  const rawOriginMap = new Map();
  const revertedSignatures = new Map();
  const cleanups = [];
  let destroyed = false;
  let revertingVarsDepth = 0;
  let lastUpdateInfo = null;
  let apiRef = null;

  const sessionStore = customEnv ? (customEnv.sessionStorage || null) : getSessionStorage();
  const useMemoryHandoff = !customEnv;

  const deepCloneFallback = (val, seen = new WeakMap(), depth = 0) => {
    if (val === null || val === undefined || typeof val !== 'object' || depth > 32) return val;
    if (seen.has(val)) return seen.get(val);
    if (Array.isArray(val)) {
      const out = [];
      seen.set(val, out);
      for (let i = 0; i < val.length; i++) {
        try {
          out[i] = deepCloneFallback(val[i], seen, depth + 1);
        } catch {
          out[i] = undefined;
        }
      }
      return out;
    }
    if (!isPlainObjectOrArray(val)) return val;
    const out = Object.getPrototypeOf(val) === null ? Object.create(null) : {};
    seen.set(val, out);
    for (const k of Object.keys(val)) {
      try {
        out[k] = deepCloneFallback(val[k], seen, depth + 1);
      } catch {
        // 跳过抛错 getter，避免快照中断
      }
    }
    return out;
  };

  const clonePlainData = value => {
    if (value === null || value === undefined || typeof value !== 'object') return value;
    try {
      if (typeof structuredClone === 'function') return structuredClone(value);
    } catch {
      // ignore
    }
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return deepCloneFallback(value);
    }
  };

  const combineHits = (aHits, bHits) => {
    const map = new Map();
    mergeRuleHitMap(map, aHits);
    mergeRuleHitMap(map, bHits);
    return hitMapToArray(map);
  };

  const mergeVarBackups = (prevBackups, newBackups) => {
    const map = new Map();
    const order = [];
    const addList = list => {
      for (const b of list || []) {
        if (!b || !b.kind) continue;
        const k = `${b.kind}:${b.messageId ?? ''}`;
        if (!map.has(k)) {
          map.set(k, b);
          order.push(k);
        }
      }
    };
    addList(prevBackups);
    addList(newBackups);
    return order.map(k => map.get(k));
  };

  const isVarDetail = d =>
    Boolean(d && typeof d.varPath === 'string' && /^(?:mvu|msg|chat)(?:#\d+)?(?:[.\[(]|$)/.test(d.varPath));

  const buildSessionSnapshot = (limit = MAX_FLOOR_CACHE, includeVarBackups = true) => ({
    version: 1,
    savedAt: Date.now(),
    historyList: historyList
      .filter(h => (typeof h.rawText === 'string' && typeof h.newText === 'string') || h.entryType === 'variables')
      .slice(0, Math.min(limit, MAX_HISTORY_RECORDS))
      .map(h => {
        const snapEntry = {
          messageId: h.messageId,
          entryType: h.entryType || (typeof h.rawText === 'string' ? 'message' : 'variables'),
          rawText: typeof h.rawText === 'string' ? h.rawText : null,
          newText: typeof h.newText === 'string' ? h.newText : null,
          textHitCount: typeof h.textHitCount === 'number' ? h.textHitCount : 0,
          textHits: Array.isArray(h.textHits) ? h.textHits : [],
          varHitCount: typeof h.varHitCount === 'number' ? h.varHitCount : 0,
          varHits: Array.isArray(h.varHits) ? h.varHits : [],
          hitCount: h.hitCount,
          hits: Array.isArray(h.hits) ? h.hits : [],
          details: Array.isArray(h.details) ? h.details : [],
          timestamp: typeof h.timestamp === 'number' ? h.timestamp : Date.now()
        };
        if (includeVarBackups && Array.isArray(h.varBackups) && h.varBackups.length > 0) {
          snapEntry.varBackups = clonePlainData(h.varBackups);
        }
        return snapEntry;
      }),
    rawOrigins: [...rawOriginMap.entries()].slice(-limit),
    reverted: [...revertedSignatures.entries()].slice(-limit)
  });

  const persistSessionState = () => {
    if (useMemoryHandoff) {
      try {
        g[SESSION_HANDOFF_KEY] = buildSessionSnapshot(MAX_FLOOR_CACHE, true);
      } catch {
        // ignore
      }
    }
    if (!sessionStore) return;
    const attempts = [
      [MAX_FLOOR_CACHE, true],
      [3, true],
      [1, true],
      [MAX_FLOOR_CACHE, false],
      [1, false]
    ];
    for (const [lim, withBackups] of attempts) {
      try {
        sessionStore.setItem(SESSION_STATE_KEY, JSON.stringify(buildSessionSnapshot(lim, withBackups)));
        return;
      } catch {
        // 超出 sessionStorage 配额时自动缩减保留条数或裁剪大体积变量快照重试，确保最近楼层原文可恢复
      }
    }
  };

  const hydrateSessionState = () => {
    let snap = null;
    if (useMemoryHandoff && g[SESSION_HANDOFF_KEY] && typeof g[SESSION_HANDOFF_KEY] === 'object') {
      snap = g[SESSION_HANDOFF_KEY];
    } else if (sessionStore) {
      try {
        const raw = sessionStore.getItem(SESSION_STATE_KEY);
        if (raw) snap = JSON.parse(raw);
      } catch {
        snap = null;
      }
    }
    if (!snap || typeof snap !== 'object') return;
    if (Array.isArray(snap.historyList)) {
      for (const h of snap.historyList) {
        if (!h || typeof h.messageId !== 'number') continue;
        const hasMsg = typeof h.rawText === 'string' && typeof h.newText === 'string';
        const isVarOnly = h.entryType === 'variables';
        if (!hasMsg && !isVarOnly) continue;
        const details = Array.isArray(h.details) ? h.details : [];
        const varDetails = details.filter(isVarDetail);
        const textDetails = details.filter(d => !isVarDetail(d));
        const varHitCount = typeof h.varHitCount === 'number' ? h.varHitCount : varDetails.length;
        const totalHitCount = typeof h.hitCount === 'number' ? h.hitCount : details.length;
        const textHitCount = typeof h.textHitCount === 'number'
          ? h.textHitCount
          : (hasMsg ? Math.max(textDetails.length, totalHitCount - varHitCount) : 0);
        const hits = Array.isArray(h.hits) ? h.hits : [];
        historyList.push({
          messageId: h.messageId,
          entryType: isVarOnly ? 'variables' : 'message',
          rawText: hasMsg ? h.rawText : null,
          newText: hasMsg ? h.newText : null,
          textHitCount,
          textHits: Array.isArray(h.textHits) ? h.textHits : (hasMsg && varHitCount === 0 ? hits : []),
          varHitCount,
          varHits: Array.isArray(h.varHits) ? h.varHits : (isVarOnly ? hits : []),
          hitCount: totalHitCount,
          hits,
          details,
          varBackups: Array.isArray(h.varBackups) ? h.varBackups : [],
          timestamp: typeof h.timestamp === 'number' ? h.timestamp : Date.now()
        });
        if (historyList.length >= MAX_HISTORY_RECORDS) break;
      }
    }
    if (Array.isArray(snap.rawOrigins)) {
      for (const item of snap.rawOrigins.slice(-MAX_FLOOR_CACHE)) {
        if (
          Array.isArray(item) &&
          typeof item[0] === 'number' &&
          item[1] &&
          typeof item[1].rawText === 'string' &&
          typeof item[1].lastWrittenText === 'string'
        ) {
          rawOriginMap.set(item[0], { rawText: item[1].rawText, lastWrittenText: item[1].lastWrittenText });
        }
      }
      while (rawOriginMap.size > MAX_FLOOR_CACHE) {
        rawOriginMap.delete(rawOriginMap.keys().next().value);
      }
    }
    if (Array.isArray(snap.reverted)) {
      for (const item of snap.reverted.slice(-MAX_FLOOR_CACHE)) {
        if (Array.isArray(item) && typeof item[0] === 'number' && typeof item[1] === 'string') {
          revertedSignatures.set(item[0], item[1]);
        }
      }
      while (revertedSignatures.size > MAX_FLOOR_CACHE) {
        revertedSignatures.delete(revertedSignatures.keys().next().value);
      }
    }
  };

  hydrateSessionState();

  const notify = (level, msg) => {
    if (!config.showToast && level === 'info') return;
    try {
      if (env.toastr && typeof env.toastr[level] === 'function') {
        env.toastr[level](msg, '古法杀古风');
      }
    } catch {
      // ignore
    }
  };

  const syncConfigFromStorage = () => {
    if (destroyed || !configStore) return false;
    let raw = null;
    try {
      raw = configStore.getItem(STORAGE_KEY);
    } catch {
      return false;
    }
    if (raw === lastConfigRaw) return false;
    if (!raw) return false;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
      config = normalizeConfig(parsed);
      lastConfigRaw = raw;
      configLoadCorrupted = false;
      if (typeof activePanelSyncUi === 'function') activePanelSyncUi();
      return true;
    } catch {
      return false;
    }
  };

  const mutateConfig = (updater, { silentWriteError = false } = {}) => {
    syncConfigFromStorage();
    const nextInput = typeof updater === 'function' ? updater(config) : updater;
    const normalizedNext = normalizeConfig(nextInput);
    const nextSerialized = JSON.stringify(normalizedNext);
    if (lastConfigRaw !== null && nextSerialized === lastConfigRaw) {
      config = normalizedNext;
      return { config: normalizedNext, raw: lastConfigRaw, saved: true, unchanged: true, reason: 'unchanged', error: null };
    }
    const res = saveConfigDetailed(normalizedNext, configStore);
    config = res.config;
    if (res.saved) {
      lastConfigRaw = res.raw;
      configLoadCorrupted = false;
    } else if (!silentWriteError && (res.reason === 'write-error' || !customEnv)) {
      notify(
        'warning',
        `配置仅在当前页面生效，写入本地存储失败（可能浏览器存储空间已满或处于受限模式）：${res.error || res.reason}`
      );
    }
    return res;
  };

  const trackRawOrigin = (messageId, rawText, lastWrittenText) => {
    if (rawOriginMap.has(messageId)) {
      const prev = rawOriginMap.get(messageId);
      rawOriginMap.delete(messageId);
      rawOriginMap.set(messageId, { rawText: prev.rawText, lastWrittenText });
    } else {
      rawOriginMap.set(messageId, { rawText, lastWrittenText });
      while (rawOriginMap.size > MAX_FLOOR_CACHE) {
        const oldestKey = rawOriginMap.keys().next().value;
        rawOriginMap.delete(oldestKey);
      }
    }
    persistSessionState();
  };

  const trackRevertedSignature = (messageId, rawText) => {
    if (revertedSignatures.has(messageId)) {
      revertedSignatures.delete(messageId);
    }
    revertedSignatures.set(messageId, rawText);
    while (revertedSignatures.size > MAX_FLOOR_CACHE) {
      const oldestKey = revertedSignatures.keys().next().value;
      revertedSignatures.delete(oldestKey);
    }
  };

  const removeHistory = messageId => {
    const idx = historyList.findIndex(x => x.messageId === messageId);
    if (idx >= 0) {
      historyList.splice(idx, 1);
      persistSessionState();
    }
  };

  const clearTextHistory = messageId => {
    const idx = historyList.findIndex(x => x.messageId === messageId);
    if (idx < 0) return;
    const prev = historyList[idx];
    const hasVars =
      (Array.isArray(prev.varBackups) && prev.varBackups.length > 0) ||
      (prev.varHitCount || 0) > 0;
    if (!hasVars) {
      historyList.splice(idx, 1);
    } else {
      const varDetails = Array.isArray(prev.details) ? prev.details.filter(isVarDetail) : [];
      const varHitCount = typeof prev.varHitCount === 'number' ? prev.varHitCount : varDetails.length;
      const varHits = Array.isArray(prev.varHits) ? prev.varHits : [];
      historyList[idx] = {
        messageId,
        entryType: 'variables',
        rawText: null,
        newText: null,
        textHitCount: 0,
        textHits: [],
        varHitCount,
        varHits,
        hitCount: varHitCount,
        hits: varHits,
        details: varDetails,
        varBackups: Array.isArray(prev.varBackups) ? prev.varBackups : [],
        timestamp: Date.now()
      };
    }
    persistSessionState();
  };

  let mvuApi = env.Mvu && typeof env.Mvu === 'object' ? env.Mvu : null;
  let mvuHooked = false;

  const mergeVariableHistory = (messageId, varRes) => {
    if (!varRes || !varRes.changed) return;
    const existingIdx = historyList.findIndex(x => x.messageId === messageId);
    if (existingIdx >= 0) {
      const prev = historyList[existingIdx];
      const textDetails = Array.isArray(prev.details) ? prev.details.filter(d => !isVarDetail(d)) : [];
      const prevVarDetails = Array.isArray(prev.details) ? prev.details.filter(isVarDetail) : [];
      const hasMsg = typeof prev.rawText === 'string';
      const textHitCount = hasMsg
        ? (typeof prev.textHitCount === 'number' ? prev.textHitCount : textDetails.length)
        : 0;
      const textHits = hasMsg
        ? (Array.isArray(prev.textHits) && prev.textHits.length > 0 ? prev.textHits : (prevVarDetails.length === 0 ? prev.hits : []))
        : [];
      const prevVarHits = Array.isArray(prev.varHits) && prev.varHits.length > 0
        ? prev.varHits
        : (!hasMsg ? prev.hits : []);
      const varHits = combineHits(prevVarHits, varRes.hits);
      const varHitCount = (typeof prev.varHitCount === 'number' ? prev.varHitCount : prevVarDetails.length) + varRes.hitCount;
      const mergedDetails = [...textDetails, ...prevVarDetails, ...varRes.details];
      const mergedBackups = mergeVarBackups(prev.varBackups, varRes.backups);
      historyList.splice(existingIdx, 1);
      historyList.unshift({
        ...prev,
        textHitCount,
        textHits,
        varHitCount,
        varHits,
        hitCount: textHitCount + varHitCount,
        hits: combineHits(textHits, varHits),
        details: mergedDetails,
        varBackups: mergedBackups,
        timestamp: Date.now()
      });
    } else {
      historyList.unshift({
        messageId,
        entryType: 'variables',
        rawText: null,
        newText: null,
        textHitCount: 0,
        textHits: [],
        varHitCount: varRes.hitCount,
        varHits: Array.isArray(varRes.hits) ? varRes.hits : [],
        hitCount: varRes.hitCount,
        hits: Array.isArray(varRes.hits) ? varRes.hits : [],
        details: varRes.details,
        varBackups: Array.isArray(varRes.backups) ? varRes.backups : [],
        timestamp: Date.now()
      });
    }
    if (historyList.length > MAX_HISTORY_RECORDS) historyList.length = MAX_HISTORY_RECORDS;
    persistSessionState();
  };

  const recordHistory = entry => {
    const existingIdx = historyList.findIndex(x => x.messageId === entry.messageId);
    if (existingIdx >= 0) {
      const prev = historyList[existingIdx];
      const prevVarDetails = Array.isArray(prev.details) ? prev.details.filter(isVarDetail) : [];
      const prevVarHitCount = typeof prev.varHitCount === 'number' ? prev.varHitCount : prevVarDetails.length;
      const prevVarHits = Array.isArray(prev.varHits) && prev.varHits.length > 0
        ? prev.varHits
        : (typeof prev.rawText !== 'string' ? prev.hits : []);
      const textHitCount = entry.hitCount;
      const textHits = Array.isArray(entry.hits) ? entry.hits : [];
      const mergedBackups = mergeVarBackups(prev.varBackups, entry.varBackups);
      historyList.splice(existingIdx, 1);
      historyList.unshift({
        ...entry,
        entryType: 'message',
        rawText: typeof prev.rawText === 'string' ? prev.rawText : entry.rawText,
        textHitCount,
        textHits,
        varHitCount: prevVarHitCount,
        varHits: prevVarHits,
        hitCount: textHitCount + prevVarHitCount,
        hits: combineHits(textHits, prevVarHits),
        details: [...(entry.details || []), ...prevVarDetails],
        varBackups: mergedBackups
      });
    } else {
      historyList.unshift({
        ...entry,
        entryType: 'message',
        textHitCount: entry.hitCount,
        textHits: Array.isArray(entry.hits) ? entry.hits : [],
        varHitCount: 0,
        varHits: [],
        varBackups: Array.isArray(entry.varBackups) ? entry.varBackups : []
      });
    }
    if (historyList.length > MAX_HISTORY_RECORDS) historyList.length = MAX_HISTORY_RECORDS;
    persistSessionState();
  };

  async function resolveTargetMessageId(explicitId) {
    if (typeof explicitId === 'number' && !Number.isNaN(explicitId) && explicitId >= 0) {
      return explicitId;
    }
    const latest = await findLatestAssistantMessage();
    if (latest && typeof latest.messageId === 'number' && latest.messageId >= 0) {
      return latest.messageId;
    }
    if (typeof env.getLastMessageId === 'function') {
      const lastId = await Promise.resolve(env.getLastMessageId());
      if (typeof lastId === 'number' && !Number.isNaN(lastId) && lastId >= 0) return lastId;
    }
    try {
      const tail = await Promise.resolve(env.getChatMessages(-1));
      if (Array.isArray(tail) && tail[0] && typeof tail[0].message_id === 'number') {
        return tail[0].message_id;
      }
    } catch {
      // ignore
    }
    return -1;
  }

  /**
   * 扫描并净化指定楼层与当前聊天变量中的自然语言古风词（严格只改字符串值，绝不改键名与路径），完成后轻量刷新楼层显示。
   */
  async function sanitizeVariablesNow({
    messageId,
    force = true,
    silent = false,
    skipRefresh = false,
    recordUndo = true,
    includeChatVars = undefined
  } = {}) {
    if (destroyed) return { changed: false, reason: 'destroyed', hitCount: 0, hits: [], details: [], backups: [] };
    syncConfigFromStorage();
    if (!force && !config.enabled) {
      return { changed: false, reason: 'disabled', hitCount: 0, hits: [], details: [], backups: [] };
    }
    const shouldScanChatVars = includeChatVars !== undefined ? Boolean(includeChatVars) : Boolean(config.sanitizeChatVariables);

    if (!mvuApi && !customEnv) {
      const latestMvu = resolveTavernEnv().Mvu;
      if (latestMvu && typeof latestMvu === 'object') {
        mvuApi = latestMvu;
        attachMvuHooks(latestMvu);
      }
    }

    const hasMvu = Boolean(
      mvuApi &&
      typeof mvuApi.getMvuData === 'function' &&
      typeof mvuApi.replaceMvuData === 'function'
    );
    const hasVars = Boolean(
      typeof env.getVariables === 'function' &&
      typeof env.replaceVariables === 'function'
    );
    const hasChatMsgData = Boolean(
      typeof env.getChatMessages === 'function' &&
      typeof env.setChatMessages === 'function'
    );
    if (!hasMvu && !hasVars && !hasChatMsgData) {
      if (!silent) notify('warning', '当前环境未检测到酒馆助手变量接口');
      return { changed: false, reason: 'no-variable-api', hitCount: 0, hits: [], details: [], backups: [] };
    }

    let lastMsgId = -1;
    if (typeof env.getLastMessageId === 'function') {
      try {
        const lid = await Promise.resolve(env.getLastMessageId());
        if (typeof lid === 'number' && !Number.isNaN(lid) && lid >= 0) lastMsgId = lid;
      } catch {
        // ignore
      }
    }
    const targetId = await resolveTargetMessageId(messageId);
    const floorCandidates = [];
    if (targetId >= 0) floorCandidates.push(targetId);
    if (messageId === undefined && lastMsgId >= 0 && lastMsgId !== targetId) {
      floorCandidates.push(lastMsgId);
    }

    const lockKeys = floorCandidates.map(id => `vars:${id}`);
    if (lockKeys.length === 0) lockKeys.push('vars:chat');
    if (lockKeys.some(k => sanitizingKeys.has(k))) {
      return { changed: false, reason: 'reentrant', hitCount: 0, hits: [], details: [], backups: [] };
    }

    for (const k of lockKeys) sanitizingKeys.add(k);
    try {
      const engineCfg = { ...config, enabled: true };
      const backups = [];
      const details = [];
      const hitMap = new Map();
      const touchedMessageIds = new Set();
      let hitCount = 0;
      const multiFloor = floorCandidates.length > 1;

      for (const fid of floorCandidates) {
        const mvuPrefix = multiFloor ? `mvu#${fid}` : 'mvu';
        const msgPrefix = multiFloor ? `msg#${fid}` : 'msg';
        let floorChangedByMvu = false;
        if (hasMvu) {
          try {
            const prevMvu = await Promise.resolve(mvuApi.getMvuData({ type: 'message', message_id: fid }));
            if (prevMvu && typeof prevMvu === 'object') {
              const snapshot = clonePlainData(prevMvu);
              const res = sanitizeVariableTree(prevMvu, engineCfg, { pathPrefix: mvuPrefix });
              if (res.changed) {
                await Promise.resolve(mvuApi.replaceMvuData(res.data, { type: 'message', message_id: fid }));
                backups.push({ kind: 'mvu-message', messageId: fid, snapshot });
                touchedMessageIds.add(fid);
                floorChangedByMvu = true;
                hitCount += res.hitCount;
                mergeRuleHitMap(hitMap, res.hits);
                details.push(...res.details);
              }
            }
          } catch {
            // ignore if this floor has no MVU data yet
          }
        }

        let floorChangedByVars = false;
        if (hasVars) {
          try {
            const prevMsgVars = await Promise.resolve(env.getVariables({ type: 'message', message_id: fid }));
            if (prevMsgVars && typeof prevMsgVars === 'object') {
              const snapshot = clonePlainData(prevMsgVars);
              // 同楼层 MVU 已处理时仅跳过 MVU 专属顶层键，既防双计次又不漏杀同楼层其他平级变量
              const varOpts = floorChangedByMvu
                ? { pathPrefix: msgPrefix, skipKeys: MVU_SKIP_VAR_KEYS }
                : { pathPrefix: msgPrefix };
              const res = sanitizeVariableTree(prevMsgVars, engineCfg, varOpts);
              if (res.changed) {
                await Promise.resolve(env.replaceVariables(res.data, { type: 'message', message_id: fid }));
                backups.push({ kind: 'vars-message', messageId: fid, snapshot });
                touchedMessageIds.add(fid);
                floorChangedByVars = true;
                hitCount += res.hitCount;
                mergeRuleHitMap(hitMap, res.hits);
                details.push(...res.details);
              }
            }
          } catch {
            // ignore
          }
        }

        if (!floorChangedByMvu && !floorChangedByVars && hasChatMsgData) {
          try {
            const msgList = await Promise.resolve(env.getChatMessages(fid));
            const msgObj = Array.isArray(msgList) ? msgList[0] : null;
            if (msgObj && msgObj.data && typeof msgObj.data === 'object') {
              const snapshot = clonePlainData(msgObj.data);
              const res = sanitizeVariableTree(msgObj.data, engineCfg, { pathPrefix: msgPrefix });
              if (res.changed) {
                await Promise.resolve(env.setChatMessages([{ message_id: fid, data: res.data }], { refresh: 'none' }));
                backups.push({ kind: 'chatmsg-data', messageId: fid, snapshot });
                touchedMessageIds.add(fid);
                hitCount += res.hitCount;
                mergeRuleHitMap(hitMap, res.hits);
                details.push(...res.details);
              }
            }
          } catch {
            // ignore
          }
        }
      }

      if (hasVars && shouldScanChatVars) {
        const holdsChatLock = lockKeys.includes('vars:chat');
        const acquiredLocalChatLock = !holdsChatLock && !sanitizingKeys.has('vars:chat');
        if (holdsChatLock || acquiredLocalChatLock) {
          if (acquiredLocalChatLock) sanitizingKeys.add('vars:chat');
          try {
            const prevChatVars = await Promise.resolve(env.getVariables({ type: 'chat' }));
            if (prevChatVars && typeof prevChatVars === 'object') {
              const snapshot = clonePlainData(prevChatVars);
              const res = sanitizeVariableTree(prevChatVars, engineCfg, { pathPrefix: 'chat' });
              if (res.changed) {
                await Promise.resolve(env.replaceVariables(res.data, { type: 'chat' }));
                backups.push({ kind: 'vars-chat', snapshot });
                hitCount += res.hitCount;
                mergeRuleHitMap(hitMap, res.hits);
                details.push(...res.details);
              }
            }
          } catch {
            // ignore
          } finally {
            if (acquiredLocalChatLock) sanitizingKeys.delete('vars:chat');
          }
        }
      }

      const changed = backups.length > 0;
      const hits = hitMapToArray(hitMap);
      const effectiveMessageId = targetId >= 0 ? targetId : lastMsgId;
      const result = { changed, messageId: effectiveMessageId, hitCount, hits, details, backups };

      if (changed) {
        if (!skipRefresh) {
          const refreshIds = touchedMessageIds.size > 0
            ? [...touchedMessageIds]
            : (effectiveMessageId >= 0 ? [effectiveMessageId] : []);
          if (refreshIds.length > 0) {
            try {
              await Promise.resolve(
                env.setChatMessages(refreshIds.map(id => ({ message_id: id })), { refresh: 'affected' })
              );
            } catch {
              // ignore
            }
          }
        }
        if (recordUndo) {
          mergeVariableHistory(effectiveMessageId, result);
        }
        if (!silent) {
          notify('success', `已净化变量 ${hitCount} 处（${formatPairsPreview(details)}）并刷新显示`);
        }
      } else if (!silent) {
        notify('info', shouldScanChatVars ? '当前楼层与聊天变量中未命中古风词' : '当前楼层变量中未命中古风词');
      }

      return result;
    } finally {
      for (const k of lockKeys) sanitizingKeys.delete(k);
    }
  }

  async function processMessage(messageId, { force = false, reprocessFromRaw = false } = {}) {
    if (destroyed) return { changed: false, reason: 'destroyed' };
    syncConfigFromStorage();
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

      const originalMessage = msg.message;
      if (!force && revertedSignatures.get(messageId) === originalMessage) {
        return { changed: false, reason: 'reverted-by-user' };
      }

      const origin = rawOriginMap.get(messageId);
      const canReprocessFromRaw = Boolean(reprocessFromRaw && origin && originalMessage === origin.lastWrittenText);
      const baseText = canReprocessFromRaw ? origin.rawText : originalMessage;

      const res = applyAntiArchaic(baseText, { ...config, enabled: true });

      if (canReprocessFromRaw) {
        let textChanged = false;
        let restoredToRaw = false;
        if (res.text !== originalMessage) {
          textChanged = true;
          await Promise.resolve(
            env.setChatMessages([{ message_id: messageId, message: res.text }], { refresh: 'affected' })
          );
          trackRawOrigin(messageId, baseText, res.text);
          if (!res.changed) {
            restoredToRaw = true;
            clearTextHistory(messageId);
            trackRevertedSignature(messageId, baseText);
            persistSessionState();
          } else {
            revertedSignatures.delete(messageId);
            recordHistory({
              messageId,
              rawText: baseText,
              newText: res.text,
              hitCount: res.hitCount,
              hits: res.hits,
              details: res.details,
              timestamp: Date.now()
            });
          }
        }

        const varRes = config.sanitizeVariables
          ? await sanitizeVariablesNow({ messageId, force: true, silent: true, skipRefresh: false, recordUndo: true })
          : { changed: false, hitCount: 0, hits: [], details: [], backups: [] };

        if (restoredToRaw) {
          notify(
            'success',
            varRes.changed
              ? `已自动撤回并重配第 ${messageId} 楼（正文已恢复原文，变量净化 ${varRes.hitCount} 处）`
              : `已自动撤回并重配第 ${messageId} 楼：当前配置下已恢复原文`
          );
          return { changed: true, restoredToRaw: true, fromRaw: true, hitCount: varRes.hitCount, hits: varRes.hits, details: varRes.details, varChanged: varRes.changed, messageId };
        }
        if (textChanged) {
          const extraVar = varRes.changed ? `，变量 ${varRes.hitCount} 处` : '';
          notify('success', `已自动撤回并重配第 ${messageId} 楼（正文 ${res.hitCount} 处${extraVar}：${formatPairsPreview(res.details)}）`);
          return { changed: true, fromRaw: true, hitCount: res.hitCount + varRes.hitCount, hits: res.hits, details: [...res.details, ...varRes.details], varChanged: varRes.changed, messageId };
        }
        if (varRes.changed) {
          notify('success', `第 ${messageId} 楼变量已同步净化 ${varRes.hitCount} 处：${formatPairsPreview(varRes.details)}`);
          return { changed: true, fromRaw: true, hitCount: varRes.hitCount, hits: varRes.hits, details: varRes.details, varChanged: true, messageId };
        }
        return { changed: false, fromRaw: true, hitCount: res.hitCount, hits: res.hits, details: res.details, varChanged: false, messageId };
      }

      if (res.changed) {
        await Promise.resolve(
          env.setChatMessages([{ message_id: messageId, message: res.text }], { refresh: 'affected' })
        );
        revertedSignatures.delete(messageId);
        trackRawOrigin(messageId, originalMessage, res.text);
        recordHistory({
          messageId,
          rawText: originalMessage,
          newText: res.text,
          hitCount: res.hitCount,
          hits: res.hits,
          details: res.details,
          timestamp: Date.now()
        });
      }

      const varRes = config.sanitizeVariables
        ? await sanitizeVariablesNow({ messageId, force: true, silent: true, skipRefresh: false, recordUndo: true })
        : { changed: false, hitCount: 0, hits: [], details: [], backups: [] };

      if (!res.changed && !varRes.changed) {
        return { changed: false, hitCount: 0, hits: [], details: [], varChanged: false };
      }

      if (res.changed && varRes.changed) {
        notify('info', `第 ${messageId} 楼已替换正文 ${res.hitCount} 处、变量 ${varRes.hitCount} 处`);
      } else if (res.changed) {
        notify('info', `第 ${messageId} 楼已替换 ${res.hitCount} 处：${formatPairsPreview(res.details)}`);
      } else {
        notify('info', `第 ${messageId} 楼变量已净化 ${varRes.hitCount} 处：${formatPairsPreview(varRes.details)}`);
      }

      return {
        changed: true,
        hitCount: res.hitCount + varRes.hitCount,
        hits: res.hits,
        details: [...res.details, ...varRes.details],
        varChanged: varRes.changed,
        messageId
      };
    } finally {
      processingIds.delete(messageId);
    }
  }

  async function findLatestAssistantMessage() {
    let lastId = -1;
    if (typeof env.getLastMessageId === 'function') {
      lastId = await Promise.resolve(env.getLastMessageId());
    } else {
      const tail = await Promise.resolve(env.getChatMessages(-1));
      if (Array.isArray(tail) && tail[0] && typeof tail[0].message_id === 'number') {
        lastId = tail[0].message_id;
      }
    }
    if (typeof lastId !== 'number' || lastId < 0) return null;
    for (let id = lastId; id >= Math.max(0, lastId - 8); id--) {
      const list = await Promise.resolve(env.getChatMessages(id));
      if (Array.isArray(list) && list[0] && list[0].role === 'assistant') {
        return { messageId: id, message: list[0].message || '' };
      }
    }
    return null;
  }

  async function processLatestAssistant() {
    const latest = await findLatestAssistantMessage();
    if (!latest) {
      notify('warning', '最近楼层中未找到 AI 回复');
      return { changed: false, reason: 'no-assistant' };
    }
    const res = await processMessage(latest.messageId, { force: true, reprocessFromRaw: true });
    if (!res.changed) {
      notify('info', res.fromRaw ? `第 ${latest.messageId} 楼按最新配置重配后结果无变化` : `第 ${latest.messageId} 楼未命中任何古风词`);
    }
    return res;
  }

  async function revertLast() {
    if (historyList.length === 0) {
      notify('warning', '当前会话暂无可撤回的替换记录');
      return { reverted: false };
    }
    const last = historyList[0];
    const hasRawText = typeof last.rawText === 'string';
    const hasVarBackups = Array.isArray(last.varBackups) && last.varBackups.length > 0;
    const lockId = typeof last.messageId === 'number' && last.messageId >= 0 ? last.messageId : null;
    const affectedIds = new Set();
    if (lockId !== null) affectedIds.add(lockId);
    if (hasVarBackups) {
      for (const b of last.varBackups) {
        if (b && typeof b.messageId === 'number' && b.messageId >= 0) {
          affectedIds.add(b.messageId);
        }
      }
    }
    for (const id of affectedIds) processingIds.add(id);
    if (hasVarBackups) revertingVarsDepth++;
    try {
      if (hasVarBackups) {
        for (let i = last.varBackups.length - 1; i >= 0; i--) {
          const b = last.varBackups[i];
          if (!b) continue;
          if (b.kind === 'mvu-message' && mvuApi && typeof mvuApi.replaceMvuData === 'function') {
            await Promise.resolve(mvuApi.replaceMvuData(clonePlainData(b.snapshot), { type: 'message', message_id: b.messageId }));
          } else if (b.kind === 'vars-message' && typeof env.replaceVariables === 'function') {
            await Promise.resolve(env.replaceVariables(clonePlainData(b.snapshot), { type: 'message', message_id: b.messageId }));
          } else if (b.kind === 'vars-chat' && typeof env.replaceVariables === 'function') {
            await Promise.resolve(env.replaceVariables(clonePlainData(b.snapshot), { type: 'chat' }));
          } else if (b.kind === 'chatmsg-data' && typeof env.setChatMessages === 'function') {
            await Promise.resolve(env.setChatMessages([{ message_id: b.messageId, data: clonePlainData(b.snapshot) }], { refresh: 'none' }));
          }
        }
      }
      if (hasRawText && lockId !== null) {
        trackRevertedSignature(lockId, last.rawText);
        trackRawOrigin(lockId, last.rawText, last.rawText);
        await Promise.resolve(
          env.setChatMessages([{ message_id: lockId, message: last.rawText }], { refresh: 'affected' })
        );
        const extraRefreshIds = [...affectedIds].filter(id => id !== lockId);
        if (extraRefreshIds.length > 0 && typeof env.setChatMessages === 'function') {
          try {
            await Promise.resolve(
              env.setChatMessages(extraRefreshIds.map(id => ({ message_id: id })), { refresh: 'affected' })
            );
          } catch {
            // ignore
          }
        }
      } else if (hasVarBackups && typeof env.setChatMessages === 'function') {
        const refreshIds = [...affectedIds];
        if (refreshIds.length === 0) {
          const fallbackTarget = await resolveTargetMessageId();
          if (fallbackTarget >= 0) {
            affectedIds.add(fallbackTarget);
            processingIds.add(fallbackTarget);
            refreshIds.push(fallbackTarget);
          }
        }
        if (refreshIds.length > 0) {
          try {
            await Promise.resolve(
              env.setChatMessages(refreshIds.map(id => ({ message_id: id })), { refresh: 'affected' })
            );
          } catch {
            // ignore
          }
        }
      }
      const idx = historyList.indexOf(last);
      if (idx >= 0) historyList.splice(idx, 1);
      persistSessionState();
      const label = lockId !== null ? `第 ${lockId} 楼` : '当前聊天';
      if (hasRawText && hasVarBackups) {
        notify('success', `已撤回${label}的杀古风替换与变量修改`);
      } else if (hasVarBackups) {
        notify('success', `已撤回${label}的变量净化`);
      } else {
        notify('success', `已撤回${label}的杀古风替换`);
      }
      return { reverted: true, messageId: last.messageId, varsReverted: hasVarBackups };
    } finally {
      if (hasVarBackups) revertingVarsDepth = Math.max(0, revertingVarsDepth - 1);
      for (const id of affectedIds) processingIds.delete(id);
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
        // ignore
      }
    });
  }

  const attachMvuHooks = mvu => {
    if (mvuHooked || destroyed || !mvu || typeof mvu !== 'object') return;
    if (mvu.events && mvu.events.VARIABLE_UPDATE_ENDED) {
      mvuHooked = true;
      registerListener(mvu.events.VARIABLE_UPDATE_ENDED, async variables => {
        if (destroyed || revertingVarsDepth > 0) return;
        syncConfigFromStorage();
        if (!config.enabled || !config.sanitizeVariables) return;
        if (!variables || typeof variables !== 'object') return;
        const prevSnapshot = clonePlainData(variables);
        const res = sanitizeVariableTreeInPlace(variables, { ...config, enabled: true }, { pathPrefix: 'mvu' });
        if (!res.changed) return;
        const targetId = await resolveTargetMessageId();
        if (destroyed) return;
        mergeVariableHistory(targetId, {
          ...res,
          backups: targetId >= 0 ? [{ kind: 'mvu-message', messageId: targetId, snapshot: prevSnapshot }] : []
        });
        notify('info', `已同步净化 MVU 变量 ${res.hitCount} 处：${formatPairsPreview(res.details)}`);
      });
    }
  };

  if (mvuApi) {
    attachMvuHooks(mvuApi);
  } else if (typeof env.waitGlobalInitialized === 'function') {
    Promise.resolve(env.waitGlobalInitialized('Mvu'))
      .then(mod => {
        if (!destroyed && mod && typeof mod === 'object') {
          mvuApi = mod;
          attachMvuHooks(mod);
        }
      })
      .catch(() => {});
  }

  registerListener(env.tavern_events.MESSAGE_RECEIVED, async messageId => {
    if (typeof messageId === 'number') await processMessage(messageId);
  });
  if (env.tavern_events.MESSAGE_SWIPED) {
    registerListener(env.tavern_events.MESSAGE_SWIPED, async messageId => {
      syncConfigFromStorage();
      if (config.handleSwipe && typeof messageId === 'number') await processMessage(messageId);
    });
  }

  const resolveCurrentScriptId = () => {
    if (typeof env.getScriptId === 'function') {
      try {
        const id = env.getScriptId();
        if (typeof id === 'string' && id.trim()) return id.trim();
      } catch {
        // ignore
      }
    }
    if (typeof env.getIframeName === 'function') {
      try {
        const name = String(env.getIframeName() || '').trim();
        if (name.startsWith('TH-script--')) {
          const parts = name.split('--');
          const last = parts[parts.length - 1];
          if (last) return last;
        }
      } catch {
        // ignore
      }
    }
    return null;
  };

  const fetchTextWithTimeout = async (url, timeoutMs = 8000) => {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, {
        cache: 'no-store',
        ...(controller ? { signal: controller.signal } : {})
      });
      if (!res || !res.ok) {
        return { ok: false, status: res ? res.status : 'ERR', text: '' };
      }
      return { ok: true, status: res.status, text: await res.text() };
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  };

  /**
   * 跨作用域两阶段定位宿主脚本：
   * 1) 若已知 scriptId，先在全部 3 个作用域做精确 ID 匹配；一旦定位到所属作用域，仅锁定该作用域，绝不触碰其他作用域的副本；
   * 2) 仅当 scriptId 为空或 3 个作用域均未找到该 ID 时，才回退按特征匹配（且自动跳过显式禁用的副本）。
   */
  async function scanHostScopes(nextUrl, { fullSource = null, onlyIfOlderThan = null, detectOnly = true } = {}) {
    if (typeof env.getScriptTrees !== 'function') {
      return { supported: false, mode: 'none', scriptId: null, entries: [], anyChanged: false, modes: [] };
    }
    const scriptId = resolveCurrentScriptId();
    const loaded = [];
    for (const scope of ['global', 'character', 'preset']) {
      if (destroyed) break;
      try {
        const curTrees = await Promise.resolve(env.getScriptTrees({ type: scope }));
        if (Array.isArray(curTrees) && curTrees.length > 0) {
          loaded.push({ scope, trees: curTrees });
        }
      } catch {
        // 某些作用域（如未选中角色卡时的 character）不可用，跳过
      }
    }

    const collect = (mode, opts) => {
      const entries = [];
      const modes = [];
      let anyChanged = false;
      let totalMatched = 0;
      for (const item of loaded) {
        const preview = rewriteAntiArchaicInScriptTrees(item.trees, nextUrl, opts);
        totalMatched += preview.matchedNodes || 0;
        if (preview.matchedNodes > 0) {
          entries.push({ scope: item.scope, preview });
          if (preview.changed) anyChanged = true;
          for (const m of preview.modes || []) {
            if (!modes.includes(m)) modes.push(m);
          }
        }
      }
      return { supported: true, mode, scriptId, entries, anyChanged, modes, totalMatched };
    };

    if (scriptId) {
      const exact = collect('exact', {
        scriptId,
        allowFallback: false,
        fullSource,
        onlyIfOlderThan,
        detectOnly
      });
      if (exact.totalMatched > 0) return exact;
    }

    return collect('fallback', {
      scriptId: null,
      allowFallback: true,
      fullSource,
      onlyIfOlderThan,
      detectOnly
    });
  }

  /**
   * 将新版导入 URL（或内嵌源码）写回酒馆助手的持久化脚本库（global/character/preset），确保刷新页面后保持新版不回退。
   */
  async function persistScriptUpdate(nextUrl, { fullSource = null, onlyIfOlderThan = null } = {}) {
    if (destroyed) return { supported: false, updated: false, scopes: [], reason: 'destroyed' };
    const canRead = typeof env.getScriptTrees === 'function';
    const canUpdateWith = typeof env.updateScriptTreesWith === 'function';
    const canReplace = typeof env.replaceScriptTrees === 'function';
    if (!canRead || (!canUpdateWith && !canReplace)) {
      return { supported: false, updated: false, scopes: [], reason: 'no-script-api' };
    }

    const withTimeout = (promise, ms = 3500) => {
      let timer = null;
      return Promise.race([
        Promise.resolve(promise),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('timeout')), ms);
        })
      ]).finally(() => {
        if (timer !== null) clearTimeout(timer);
      });
    };

    const scan = await scanHostScopes(nextUrl, { fullSource, onlyIfOlderThan, detectOnly: false });
    if (destroyed) {
      return { supported: true, updated: false, scopes: [], scriptId: scan.scriptId, reason: 'destroyed' };
    }
    const rewriteOpts =
      scan.mode === 'exact'
        ? { scriptId: scan.scriptId, allowFallback: false, fullSource, onlyIfOlderThan }
        : { scriptId: null, allowFallback: true, fullSource, onlyIfOlderThan };

    const updatedScopes = [];
    for (const entry of scan.entries) {
      if (destroyed) break;
      if (!entry.preview.changed) continue;
      const scope = entry.scope;
      try {
        if (canUpdateWith) {
          let didChange = false;
          await withTimeout(
            env.updateScriptTreesWith(
              latestTrees => {
                const rw = rewriteAntiArchaicInScriptTrees(latestTrees, nextUrl, rewriteOpts);
                if (rw.changed) didChange = true;
                return rw.trees;
              },
              { type: scope }
            )
          );
          if (didChange) updatedScopes.push(scope);
        } else {
          await withTimeout(env.replaceScriptTrees(entry.preview.trees, { type: scope }));
          updatedScopes.push(scope);
        }
      } catch {
        // 某些作用域写入不可用或超时，跳过继续尝试其余匹配作用域
      }
    }

    return {
      supported: true,
      updated: updatedScopes.length > 0,
      scopes: updatedScopes,
      scriptId: scan.scriptId
    };
  }

  /**
   * 仅只读检测宿主脚本是否仍停留在旧版本（绝不在初始化时主动触发脚本重装）。
   */
  async function detectOlderHostScript() {
    const selfSemver = parseSemver(SCRIPT_VERSION);
    if (!selfSemver || selfSemver.prerelease || selfSemver.build) return false;
    if (typeof env.getScriptTrees !== 'function') return false;
    const canonicalSelfUrl = `https://gcore.jsdelivr.net/gh/${VERSION_REPO}@${selfSemver.normalized}/dist/anti-archaic.js`;
    const scan = await scanHostScopes(canonicalSelfUrl, {
      onlyIfOlderThan: selfSemver.normalized,
      detectOnly: true
    });
    return Boolean(scan.anyChanged);
  }

  let panelCleanup = null;

  function closePanel() {
    if (panelCleanup) {
      try {
        panelCleanup();
      } catch {
        // ignore
      }
      panelCleanup = null;
    }
    const doc = getUiDocument();
    if (!doc) return;
    const old = doc.getElementById(PANEL_ID);
    if (old) old.remove();
  }

  function openPanel(initialTab = 'general') {
    const doc = getUiDocument();
    if (!doc) return;
    closePanel();
    syncConfigFromStorage();

    let activeTab = initialTab;
    let builtinSearch = '';
    let builtinFilter = 'all';
    let customSearch = '';
    let customFilter = 'all';
    let editingBuiltinName = null;
    let expandedHistoryRule = null;
    let editingCustomId = null;
    let expandedLogMessageId = null;
    let expandedRuleDiff = false;
    let cachedOlderHost = null;
    let pendingImportPreview = null;
    let pendingImportMeta = null;
    let lastSuspects = [];
    let lastAnalysis = null;
    let loadedDiffBase = null;
    let lastDiffSegments = [];
    let mistakePreviewMode = 'auto';
    const twoStep = createTwoStepController();
    const disarmTwoStep = key => twoStep.disarm(key);
    const armTwoStep = (key, btn, defaultText, armedText, onConfirm, opts) =>
      twoStep.arm(key, btn, defaultText, armedText, onConfirm, opts);

    const overlay = doc.createElement('div');
    overlay.id = PANEL_ID;
    overlay.style.cssText =
      'position:fixed !important;top:0 !important;left:0 !important;right:0 !important;bottom:0 !important;width:100vw !important;height:100dvh !important;margin:0 !important;transform:none !important;z-index:2147483000 !important;background:rgba(5,8,15,0.72) !important;backdrop-filter:blur(8px) !important;-webkit-backdrop-filter:blur(8px) !important;display:flex !important;align-items:center !important;justify-content:center !important;padding:14px !important;overflow:hidden !important;box-sizing:border-box !important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",system-ui,sans-serif !important;color:#edf2f7 !important;-webkit-font-smoothing:antialiased !important;';

    const uiWin = doc.defaultView || (typeof window !== 'undefined' ? window : null);
    const syncViewportBounds = () => {
      if (!overlay.isConnected || !uiWin) return;
      const vv = uiWin.visualViewport;
      const w = Math.round(vv ? vv.width : uiWin.innerWidth || 0);
      const h = Math.round(vv ? vv.height : uiWin.innerHeight || 0);
      const top = Math.round(vv ? vv.offsetTop : 0);
      const left = Math.round(vv ? vv.offsetLeft : 0);
      if (w > 0 && h > 0) {
        overlay.style.setProperty('top', `${top}px`, 'important');
        overlay.style.setProperty('left', `${left}px`, 'important');
        overlay.style.setProperty('width', `${w}px`, 'important');
        overlay.style.setProperty('height', `${h}px`, 'important');
      }
      const isMobile = w > 0 && w <= 720;
      overlay.classList.toggle('aa-mobile', isMobile);
      overlay.style.setProperty('padding', isMobile ? '0px' : '14px', 'important');
      overlay.style.setProperty('align-items', isMobile ? 'stretch' : 'center', 'important');
    };

    const ic = {
      logo: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3z"/><path d="M9.5 12.5l1.8 1.8 3.7-4.3"/></svg>',
      close: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
      home: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
      wand: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5"/></svg>',
      list: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
      plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
      sync: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 1-15.4 6.4L3 16M3 12a9 9 0 0 1 15.4-6.4L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/></svg>',
      undo: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>',
      play: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'
    };

    overlay.innerHTML = `
      <style>
        #${PANEL_ID} * { box-sizing: border-box; }
        #${PANEL_ID} { --aa-bg: #121722; --aa-bg2: #171e2d; --aa-card: rgba(255,255,255,0.032); --aa-border: rgba(255,255,255,0.085); --aa-border-strong: rgba(255,255,255,0.14); --aa-text: #eef2f8; --aa-muted: #93a1b8; --aa-accent: #5b8cff; --aa-accent-2: #4c6ef5; --aa-green: #34d399; --aa-red: #f87171; --aa-amber: #fbbf24; }
        #${PANEL_ID} .aa-box { width:min(920px,100%); height:auto; max-height:min(88vh,860px); margin:auto; display:flex; flex-direction:column; background:linear-gradient(180deg,#161d2b 0%,#0f141e 100%); border:1px solid var(--aa-border-strong); border-radius:16px; box-shadow:0 26px 70px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.09); overflow:hidden; animation:aaFadeIn 0.16s ease-out; }
        @keyframes aaFadeIn { from { opacity:0; transform:translateY(6px) scale(0.99); } to { opacity:1; transform:none; } }
        #${PANEL_ID}.aa-mobile .aa-box { width:100% !important; height:100% !important; max-height:100% !important; margin:0 !important; border-radius:0 !important; border:none !important; box-shadow:none !important; animation:none !important; }
        #${PANEL_ID} .aa-head { flex-shrink:0; padding:14px 18px; border-bottom:1px solid var(--aa-border); display:flex; justify-content:space-between; align-items:center; gap:10px; background:linear-gradient(180deg,rgba(91,140,255,0.07) 0%,rgba(255,255,255,0.01) 100%); }
        #${PANEL_ID}.aa-mobile .aa-head { padding:10px 12px; padding-top:max(10px, env(safe-area-inset-top, 10px)); }
        #${PANEL_ID} .aa-brand { display:flex; align-items:center; gap:10px; min-width:0; flex:1; }
        #${PANEL_ID} .aa-logo { width:34px; height:34px; border-radius:10px; flex-shrink:0; display:flex; align-items:center; justify-content:center; color:#fff; background:linear-gradient(135deg,#5b8cff 0%,#7c5cff 100%); box-shadow:0 6px 16px rgba(91,140,255,0.35); }
        #${PANEL_ID} .aa-title-wrap { min-width:0; }
        #${PANEL_ID} .aa-title-row { display:flex; align-items:center; gap:7px; flex-wrap:wrap; }
        #${PANEL_ID} .aa-title { font-size:15px; font-weight:700; letter-spacing:0.2px; color:#f7fafc; white-space:nowrap; }
        #${PANEL_ID} .aa-subtitle { font-size:11.5px; color:var(--aa-muted); margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        #${PANEL_ID} .aa-head-right { display:flex; align-items:center; gap:8px; flex-shrink:0; }
        #${PANEL_ID} .aa-saved-pill { font-size:11px; color:var(--aa-green); background:rgba(52,211,153,0.12); border:1px solid rgba(52,211,153,0.28); padding:2px 8px; border-radius:999px; opacity:0; transition:opacity 0.2s; pointer-events:none; }
        #${PANEL_ID} .aa-saved-pill.show { opacity:1; }
        #${PANEL_ID} .aa-master-toggle { display:flex; align-items:center; gap:7px; padding:5px 10px 5px 11px; border-radius:999px; background:rgba(255,255,255,0.045); border:1px solid var(--aa-border); cursor:pointer; font-size:12px; font-weight:600; color:#e2e8f0; user-select:none; transition:border-color 0.15s, background 0.15s; }
        #${PANEL_ID} .aa-master-toggle:hover { border-color:rgba(91,140,255,0.45); background:rgba(91,140,255,0.08); }
        #${PANEL_ID} .aa-close-btn { width:32px; height:32px; border-radius:9px; border:1px solid var(--aa-border); background:rgba(255,255,255,0.04); color:#cbd5e1; display:flex; align-items:center; justify-content:center; cursor:pointer; transition:all 0.15s; }
        #${PANEL_ID} .aa-close-btn:hover { background:rgba(248,113,113,0.16); border-color:rgba(248,113,113,0.4); color:#fecaca; }

        #${PANEL_ID} .aa-tabs-wrap { flex-shrink:0; padding:10px 18px; border-bottom:1px solid var(--aa-border); background:rgba(0,0,0,0.18); }
        #${PANEL_ID}.aa-mobile .aa-tabs-wrap { padding:8px 10px; }
        #${PANEL_ID} .aa-tabs { display:flex; gap:4px; padding:4px; border-radius:11px; background:rgba(255,255,255,0.035); border:1px solid rgba(255,255,255,0.06); flex-wrap:wrap; }
        #${PANEL_ID}.aa-mobile .aa-tabs { flex-wrap:wrap; overflow-x:visible; gap:4px; }
        #${PANEL_ID} .aa-tab { position:relative; flex-shrink:0; white-space:nowrap; display:inline-flex; align-items:center; gap:6px; background:transparent; color:var(--aa-muted); border:1px solid transparent; border-radius:8px; padding:7px 12px; font-size:12.5px; font-weight:500; cursor:pointer; transition:all 0.15s; }
        #${PANEL_ID} .aa-tab:hover { color:#eef2f8; background:rgba(255,255,255,0.045); }
        #${PANEL_ID}.aa-mobile .aa-tab { flex:1 0 auto; justify-content:center; padding:6px 8px; font-size:12px; gap:4px; background:rgba(255,255,255,0.025); }
        #${PANEL_ID} .aa-tab.active { background:linear-gradient(135deg,rgba(91,140,255,0.24),rgba(124,92,255,0.2)); color:#ffffff; border-color:rgba(91,140,255,0.42); font-weight:600; box-shadow:0 2px 10px rgba(76,110,245,0.2); }
        #${PANEL_ID} .aa-tab-cnt { font-size:11px; padding:0 6px; border-radius:999px; background:rgba(255,255,255,0.08); color:#cbd5e1; line-height:17px; }
        #${PANEL_ID} .aa-tab.active .aa-tab-cnt { background:rgba(91,140,255,0.35); color:#fff; }
        #${PANEL_ID} .aa-tab-cnt.off { background:rgba(248,113,113,0.22); color:#fca5a5; }
        #${PANEL_ID} .aa-tab.active .aa-tab-cnt.off { background:rgba(248,113,113,0.34); color:#fecaca; }
        #${PANEL_ID} .aa-red-dot { position:absolute; top:3px; right:3px; width:8px; height:8px; border-radius:999px; background:#f85149; box-shadow:0 0 0 2px #141a26; display:none; }
        #${PANEL_ID}.aa-mobile .aa-red-dot { position:static; flex-shrink:0; margin-left:1px; box-shadow:none; }

        #${PANEL_ID} .aa-body { flex:1 1 auto; min-height:0; padding:14px 18px 16px; overflow:hidden; display:flex; flex-direction:column; }
        #${PANEL_ID}.aa-mobile .aa-body { padding:10px 12px; padding-bottom:max(14px, env(safe-area-inset-bottom, 14px)); overflow-y:auto; -webkit-overflow-scrolling:touch; display:block; }
        #${PANEL_ID} .aa-sec { display:none; }
        #${PANEL_ID} .aa-sec.active { display:block; flex:1 1 auto; min-height:0; overflow-y:auto; padding-right:2px; }
        #${PANEL_ID} .aa-sec.aa-sec-split.active { display:flex; flex-direction:column; flex:1 1 auto; min-height:0; overflow:hidden; padding-right:0; }
        #${PANEL_ID}.aa-mobile .aa-sec.active, #${PANEL_ID}.aa-mobile .aa-sec.aa-sec-split.active { display:block; height:auto; overflow:visible; padding-right:0; }

        #${PANEL_ID} .aa-gen-top { flex-shrink:0; display:flex; flex-direction:column; gap:10px; }
        #${PANEL_ID} .aa-gen-logs { flex:1 1 auto; min-height:0; display:flex; flex-direction:column; overflow:hidden; margin-top:12px; padding-top:12px; border-top:1px solid var(--aa-border); }
        #${PANEL_ID}.aa-mobile .aa-gen-logs { display:block; overflow:visible; min-height:0; }
        #${PANEL_ID} .aa-scroll-pane { flex:1 1 auto; min-height:0; overflow-y:auto; overscroll-behavior:contain; padding-right:4px; }
        #${PANEL_ID}.aa-mobile .aa-scroll-pane { max-height:52vh; overflow-y:auto; -webkit-overflow-scrolling:touch; padding-right:2px; }
        #${PANEL_ID} .aa-scroll-pane::-webkit-scrollbar, #${PANEL_ID} .aa-sec::-webkit-scrollbar, #${PANEL_ID} .aa-test-scroll::-webkit-scrollbar, #${PANEL_ID} .aa-diff-view::-webkit-scrollbar { width:6px; height:6px; }
        #${PANEL_ID} .aa-scroll-pane::-webkit-scrollbar-thumb, #${PANEL_ID} .aa-sec::-webkit-scrollbar-thumb, #${PANEL_ID} .aa-test-scroll::-webkit-scrollbar-thumb, #${PANEL_ID} .aa-diff-view::-webkit-scrollbar-thumb { background:rgba(148,163,184,0.28); border-radius:999px; }
        #${PANEL_ID} .aa-scroll-pane::-webkit-scrollbar-track, #${PANEL_ID} .aa-sec::-webkit-scrollbar-track, #${PANEL_ID} .aa-test-scroll::-webkit-scrollbar-track, #${PANEL_ID} .aa-diff-view::-webkit-scrollbar-track { background:transparent; }
        #${PANEL_ID} .aa-test-scroll { max-height:138px; overflow-y:auto; overscroll-behavior:contain; }

        #${PANEL_ID} .aa-switch { position:relative; display:inline-block; width:34px; height:19px; flex-shrink:0; }
        #${PANEL_ID} .aa-switch input { opacity:0; width:0; height:0; position:absolute; }
        #${PANEL_ID} .aa-slider { position:absolute; inset:0; background:rgba(148,163,184,0.28); border-radius:999px; transition:background 0.18s; cursor:pointer; }
        #${PANEL_ID} .aa-slider:before { content:''; position:absolute; width:15px; height:15px; left:2px; top:2px; border-radius:50%; background:#fff; box-shadow:0 1px 3px rgba(0,0,0,0.35); transition:transform 0.18s; }
        #${PANEL_ID} .aa-switch input:checked + .aa-slider { background:linear-gradient(135deg,#34d399,#10b981); }
        #${PANEL_ID} .aa-switch input:checked + .aa-slider:before { transform:translateX(15px); }

        #${PANEL_ID} .aa-switch-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(185px,1fr)); gap:8px; }
        #${PANEL_ID}.aa-mobile .aa-switch-grid { grid-template-columns:1fr 1fr; gap:6px; }
        #${PANEL_ID} .aa-switch-card { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; border-radius:10px; background:var(--aa-card); border:1px solid var(--aa-border); cursor:pointer; user-select:none; transition:border-color 0.15s, background 0.15s; }
        #${PANEL_ID} .aa-switch-card:hover { border-color:var(--aa-border-strong); background:rgba(255,255,255,0.05); }
        #${PANEL_ID} .aa-switch-label { font-size:12px; font-weight:500; color:#e2e8f0; line-height:1.3; }

        #${PANEL_ID} .aa-chip-box { display:flex; flex-wrap:wrap; gap:6px; align-items:center; min-height:28px; }
        #${PANEL_ID} .aa-chip { display:inline-flex; align-items:center; gap:5px; max-width:100%; overflow-wrap:anywhere; padding:3px 8px 3px 10px; border-radius:999px; font-size:12px; background:rgba(91,140,255,0.13); color:#bfdbfe; border:1px solid rgba(91,140,255,0.3); transition:border-color 0.15s, background 0.15s, color 0.15s; }
        #${PANEL_ID} .aa-chip.arming { background:rgba(248,113,113,0.14); color:#fecaca; border-color:rgba(248,113,113,0.55); }
        #${PANEL_ID} .aa-chip-x { flex-shrink:0; white-space:nowrap; background:transparent; border:none; color:#93c5fd; cursor:pointer; font-size:13px; line-height:1; padding:0 1px; border-radius:999px; transition:all 0.15s; }
        #${PANEL_ID} .aa-chip-x:hover { color:#fff; background:rgba(248,113,113,0.35); }
        #${PANEL_ID} .aa-chip-x.arming { background:linear-gradient(135deg,#ef4444,#dc2626); color:#fff; font-size:11px; font-weight:600; padding:2px 7px; margin-left:2px; }

        #${PANEL_ID} .aa-grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
        #${PANEL_ID}.aa-mobile .aa-grid-2 { grid-template-columns:1fr; }
        #${PANEL_ID} .aa-btn { display:inline-flex; align-items:center; justify-content:center; gap:5px; background:rgba(255,255,255,0.055); color:#e2e8f0; border:1px solid var(--aa-border-strong); border-radius:9px; padding:7px 13px; font-size:12.5px; font-weight:500; cursor:pointer; transition:all 0.15s; white-space:nowrap; }
        #${PANEL_ID} .aa-btn:hover:not(:disabled) { background:rgba(255,255,255,0.1); border-color:rgba(255,255,255,0.22); }
        #${PANEL_ID} .aa-btn:disabled { opacity:0.45; cursor:not-allowed; }
        #${PANEL_ID} .aa-btn.primary { background:linear-gradient(135deg,#5b8cff 0%,#4c6ef5 100%); color:#ffffff; border-color:rgba(147,197,253,0.35); font-weight:600; box-shadow:0 4px 14px rgba(76,110,245,0.3); }
        #${PANEL_ID} .aa-btn.primary:hover:not(:disabled) { filter:brightness(1.08); box-shadow:0 6px 18px rgba(76,110,245,0.42); }
        #${PANEL_ID} .aa-btn.danger { background:rgba(248,113,113,0.11); color:#fca5a5; border-color:rgba(248,113,113,0.32); }
        #${PANEL_ID} .aa-btn.danger:hover:not(:disabled) { background:rgba(248,113,113,0.2); border-color:rgba(248,113,113,0.5); }
        #${PANEL_ID} .aa-btn.arming { background:linear-gradient(135deg,#ef4444,#dc2626) !important; color:#fff !important; border-color:#fca5a5 !important; }
        #${PANEL_ID} .aa-btn.sm { padding:4px 9px; font-size:11.5px; border-radius:7px; }

        #${PANEL_ID} .aa-input, #${PANEL_ID} .aa-textarea, #${PANEL_ID} .aa-select { width:100%; background:rgba(7,10,16,0.72); color:#f1f5f9; border:1px solid var(--aa-border-strong); border-radius:9px; padding:8px 11px; font-size:12.5px; font-family:inherit; outline:none; transition:border-color 0.15s, box-shadow 0.15s; }
        #${PANEL_ID} .aa-input:focus, #${PANEL_ID} .aa-textarea:focus, #${PANEL_ID} .aa-select:focus { border-color:var(--aa-accent); box-shadow:0 0 0 3px rgba(91,140,255,0.2); }
        #${PANEL_ID} .aa-input.mono, #${PANEL_ID} .aa-textarea.mono { font-family:Consolas,"Cascadia Code","Microsoft YaHei",monospace; }
        #${PANEL_ID} .aa-select option { background:#121722; color:#eef2f8; }
        #${PANEL_ID} .aa-row { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
        #${PANEL_ID} .aa-muted { color:var(--aa-muted); font-size:12px; }
        #${PANEL_ID} .aa-sec-title { font-size:13px; font-weight:600; color:#f1f5f9; display:flex; align-items:center; gap:7px; }
        #${PANEL_ID} .aa-step-num { width:20px; height:20px; border-radius:50%; background:rgba(91,140,255,0.2); color:#93c5fd; border:1px solid rgba(91,140,255,0.4); font-size:11px; font-weight:700; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; }

        #${PANEL_ID} .aa-badge { display:inline-flex; align-items:center; padding:2px 8px; border-radius:999px; font-size:11px; font-weight:500; background:rgba(91,140,255,0.14); color:#93c5fd; border:1px solid rgba(91,140,255,0.28); }
        #${PANEL_ID} .aa-badge.aa-var-tag { max-width:100%; white-space:normal; word-break:break-all; }
        #${PANEL_ID} .aa-badge.warn { background:rgba(251,191,36,0.14); color:#fde68a; border-color:rgba(251,191,36,0.34); }
        #${PANEL_ID} .aa-badge.ok { background:rgba(52,211,153,0.14); color:#6ee7b7; border-color:rgba(52,211,153,0.32); }
        #${PANEL_ID} .aa-badge.off { background:rgba(248,113,113,0.14); color:#fca5a5; border-color:rgba(248,113,113,0.32); }

        #${PANEL_ID} .aa-item { background:var(--aa-card); border:1px solid var(--aa-border); border-radius:12px; padding:12px 14px; margin-bottom:10px; transition:border-color 0.15s; }
        #${PANEL_ID} .aa-item:hover { border-color:rgba(255,255,255,0.13); }
        #${PANEL_ID} .aa-item code { font-family:Consolas,"Cascadia Code",monospace; font-size:11.5px; color:#93c5fd; background:rgba(91,140,255,0.09); padding:1px 6px; border-radius:5px; word-break:break-all; }
        #${PANEL_ID} .aa-detail-row { display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; padding:8px 6px; border-top:1px solid rgba(255,255,255,0.06); font-size:12.5px; }
        #${PANEL_ID} .aa-from { background:rgba(248,113,113,0.18); color:#fca5a5; padding:1px 6px; border-radius:5px; font-weight:600; }
        #${PANEL_ID} .aa-to { background:rgba(52,211,153,0.18); color:#6ee7b7; padding:1px 6px; border-radius:5px; font-weight:600; }
        #${PANEL_ID} .aa-suspect { background:rgba(251,191,36,0.18); color:#fde68a; padding:1px 5px; border-radius:5px; cursor:pointer; border:1px solid rgba(251,191,36,0.4); }
        #${PANEL_ID} .aa-suspect.low { background:rgba(148,163,184,0.16); color:#cbd5e1; border-color:rgba(148,163,184,0.32); }
        #${PANEL_ID} .aa-diff-view { white-space:pre-wrap; word-break:break-word; line-height:1.8; max-height:230px; overflow-y:auto; font-size:13px; }
        #${PANEL_ID} .aa-diff-pair { display:inline; cursor:pointer; border-radius:5px; padding:1px 2px; transition:outline 0.12s; }
        #${PANEL_ID} .aa-diff-pair:hover { outline:1px solid var(--aa-accent); }
        #${PANEL_ID} .aa-diff-del { background:rgba(248,113,113,0.2); color:#fca5a5; text-decoration:line-through; padding:1px 5px; border-radius:4px; border:1px solid rgba(248,113,113,0.38); }
        #${PANEL_ID} .aa-diff-ins { background:rgba(52,211,153,0.2); color:#6ee7b7; text-decoration:none; padding:1px 5px; border-radius:4px; border:1px solid rgba(52,211,153,0.38); margin-left:2px; }
        #${PANEL_ID} .aa-subbox { margin-top:8px; padding:10px 12px; background:rgba(7,10,16,0.65); border:1px solid var(--aa-border); border-radius:10px; }
        #${PANEL_ID} .aa-pv-header { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-bottom:10px; margin-bottom:10px; border-bottom:1px solid var(--aa-border); }
        #${PANEL_ID} .aa-pv-pills { display:flex; flex-wrap:wrap; gap:6px; }
        #${PANEL_ID} .aa-pv-pill { display:inline-flex; align-items:center; gap:4px; padding:3px 9px; border-radius:999px; font-size:11.5px; font-weight:600; background:rgba(255,255,255,0.06); color:#dbe5f5; border:1px solid var(--aa-border); }
        #${PANEL_ID} .aa-pv-pill.add { background:rgba(52,211,153,0.14); color:#6ee7b7; border-color:rgba(52,211,153,0.34); }
        #${PANEL_ID} .aa-pv-pill.warn { background:rgba(251,191,36,0.14); color:#fde68a; border-color:rgba(251,191,36,0.34); }
        #${PANEL_ID} .aa-pv-pill.del { background:rgba(248,113,113,0.14); color:#fca5a5; border-color:rgba(248,113,113,0.34); }
        #${PANEL_ID} .aa-pv-sec { margin-top:12px; }
        #${PANEL_ID} .aa-pv-sec:first-of-type { margin-top:4px; }
        #${PANEL_ID} .aa-pv-sec-title { font-size:12.5px; font-weight:700; color:#e6eef9; margin-bottom:6px; display:flex; align-items:center; gap:6px; }
        #${PANEL_ID} .aa-pv-card { background:rgba(255,255,255,0.03); border:1px solid var(--aa-border); border-radius:10px; padding:10px 12px; margin-bottom:7px; }
        #${PANEL_ID} .aa-pv-card.add { border-left:3px solid #34d399; }
        #${PANEL_ID} .aa-pv-card.warn { border-left:3px solid #fbbf24; }
        #${PANEL_ID} .aa-pv-card.del { border-left:3px solid #f87171; }
        #${PANEL_ID} .aa-pv-line { font-size:13px; color:#f1f5f9; line-height:1.55; margin-top:4px; }
        #${PANEL_ID} .aa-pv-note { font-size:12px; color:#a5b4cb; line-height:1.5; margin-top:3px; }
        #${PANEL_ID} .aa-tech-details { margin-top:6px; }
        #${PANEL_ID} .aa-tech-details summary { cursor:pointer; font-size:11.5px; color:#8b9bb4; user-select:none; list-style:none; display:inline-flex; align-items:center; gap:4px; }
        #${PANEL_ID} .aa-tech-details summary::-webkit-details-marker { display:none; }
        #${PANEL_ID} .aa-tech-details summary::before { content:'▸'; font-size:10px; transition:transform 0.15s; }
        #${PANEL_ID} .aa-tech-details[open] summary::before { transform:rotate(90deg); }
        #${PANEL_ID} .aa-tech-details summary:hover { color:#cbd5e1; }
        #${PANEL_ID} .aa-tech-body { margin-top:6px; padding:7px 9px; border-radius:7px; background:rgba(0,0,0,0.32); border:1px solid rgba(255,255,255,0.06); font-size:11.5px; line-height:1.6; word-break:break-all; }
        #${PANEL_ID} .aa-file-tag { display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:999px; font-size:12px; background:rgba(91,140,255,0.14); color:#bfdbfe; border:1px solid rgba(91,140,255,0.3); }
        #${PANEL_ID} .aa-empty { padding:16px 12px; text-align:center; color:var(--aa-muted); font-size:12.5px; border:1px dashed rgba(255,255,255,0.1); border-radius:10px; background:rgba(255,255,255,0.015); }
      </style>
      <div class="aa-box">
        <div class="aa-head">
          <div class="aa-brand">
            <div class="aa-logo">${ic.logo}</div>
            <div class="aa-title-wrap">
              <div class="aa-title-row">
                <span class="aa-title">古法杀古风</span>
                <span class="aa-badge">${escHtml(SCRIPT_VERSION)}</span>
              </div>
              <div id="aa-summary-badge" class="aa-subtitle"></div>
            </div>
          </div>
          <div class="aa-head-right">
            <span id="aa-saved-pill" class="aa-saved-pill">✓ 已自动保存</span>
            <label class="aa-master-toggle" title="点击开启或暂停自动杀古风">
              <span id="aa-master-label">运行中</span>
              <span class="aa-switch"><input type="checkbox" id="aa-enabled" /><span class="aa-slider"></span></span>
            </label>
            <button type="button" class="aa-close-btn" data-aa-action="close" title="关闭面板 (Esc)">${ic.close}</button>
          </div>
        </div>

        <div class="aa-tabs-wrap">
          <div class="aa-tabs">
            <button type="button" class="aa-tab" data-aa-tab="general">${ic.home}<span>概览与记录</span></button>
            <button type="button" class="aa-tab" data-aa-tab="mistake">${ic.wand}<span>误杀反推</span></button>
            <button type="button" class="aa-tab" data-aa-tab="builtin">${ic.list}<span>内置规则</span><span class="aa-tab-cnt" id="aa-tab-builtin-cnt">${RULE_COUNT}</span></button>
            <button type="button" class="aa-tab" data-aa-tab="custom">${ic.plus}<span>自定义</span><span class="aa-tab-cnt" id="aa-tab-custom-cnt">0</span></button>
            <button type="button" class="aa-tab" data-aa-tab="io">${ic.sync}<span>同步与备份</span><span id="aa-update-dot" class="aa-red-dot" title="发现新版本或规则变更"></span></button>
          </div>
        </div>

        <div class="aa-body">
          <div class="aa-sec aa-sec-split" data-aa-sec="general">
            <div class="aa-gen-top">
              <div class="aa-switch-grid">
                <label class="aa-switch-card" title="关闭后将一键停用全部内置规则，仅保留自定义规则生效（原有的单条禁用、改写与历史记录均完好保留）">
                  <span class="aa-switch-label">启用内置规则</span>
                  <span class="aa-switch"><input type="checkbox" id="aa-builtin-enabled" /><span class="aa-slider"></span></span>
                </label>
                <label class="aa-switch-card" title="关闭后将一键停用全部自定义规则（原有各条自定义规则的单独启用/禁用状态均完好保留）">
                  <span class="aa-switch-label">启用自定义规则</span>
                  <span class="aa-switch"><input type="checkbox" id="aa-custom-enabled" /><span class="aa-slider"></span></span>
                </label>
                <label class="aa-switch-card" title="自动保护 Markdown 代码块、状态栏 HTML 标签与样式不被替换">
                  <span class="aa-switch-label">保护代码与标签</span>
                  <span class="aa-switch"><input type="checkbox" id="aa-protect" /><span class="aa-slider"></span></span>
                </label>
                <label class="aa-switch-card" title="左右切换 AI 回复分支（Swipe）时自动检查并处理">
                  <span class="aa-switch-label">切分支自动处理</span>
                  <span class="aa-switch"><input type="checkbox" id="aa-swipe" /><span class="aa-slider"></span></span>
                </label>
                <label class="aa-switch-card" title="跳过 <think>/<thinking>/<thought>/<reasoning>/<cot>/<思考>/<思维链> 等思考过程，仅处理正式正文">
                  <span class="aa-switch-label">跳过思考链</span>
                  <span class="aa-switch"><input type="checkbox" id="aa-think" /><span class="aa-slider"></span></span>
                </label>
                <label class="aa-switch-card" title="替换发生后在角落弹出简洁替换提示">
                  <span class="aa-switch-label">替换轻提示</span>
                  <span class="aa-switch"><input type="checkbox" id="aa-toast" /><span class="aa-slider"></span></span>
                </label>
                <label class="aa-switch-card" title="同步净化当前楼层变量（MVU/楼层变量）与 <JSONPatch> 的文本值，仅改字符串值，绝不改键名与路径">
                  <span class="aa-switch-label">同步净化变量</span>
                  <span class="aa-switch"><input type="checkbox" id="aa-sanitize-vars" /><span class="aa-slider"></span></span>
                </label>
                <label class="aa-switch-card" title="默认关闭以防误伤预设存入聊天变量的提示词（如 VOID2）；仅当你的旧卡状态栏存在聊天级变量时才需开启">
                  <span class="aa-switch-label">含聊天级变量</span>
                  <span class="aa-switch"><input type="checkbox" id="aa-sanitize-chat-vars" /><span class="aa-slider"></span></span>
                </label>
              </div>

              <div class="aa-item" style="margin-bottom:0;padding:10px 12px;">
                <div class="aa-row" style="justify-content:space-between;margin-bottom:7px;">
                  <span class="aa-sec-title" style="font-size:12.5px;">保护白名单 <span class="aa-muted" style="font-weight:400;">（命中的专有名词/角色名原样保留，改完自动生效）</span></span>
                  <div class="aa-row" style="gap:6px;">
                    <input id="aa-wl-input" class="aa-input" style="width:170px;padding:4px 9px;font-size:12px;" type="text" placeholder="输入词按回车添加..." />
                    <button type="button" class="aa-btn sm primary" data-aa-action="add-wl-chip">添加</button>
                  </div>
                </div>
                <div id="aa-wl-chips" class="aa-chip-box"></div>
                <details id="aa-ex-details" class="aa-tech-details" style="margin-top:8px;padding-top:7px;border-top:1px solid rgba(255,255,255,0.06);">
                  <summary id="aa-ex-summary">高级排除项（自定义排除标签/正则块 · 排除变量名）</summary>
                  <div style="margin-top:8px;display:flex;flex-direction:column;gap:8px;">
                    <div>
                      <div class="aa-row" style="justify-content:space-between;margin-bottom:5px;">
                        <span class="aa-muted" style="font-size:11.5px;color:#cbd5e1;"><b>排除标签 / 块</b>（填标签名如 <code>summary</code>、<code>小剧场</code> 或 <code>/正则/</code>，整块原样跳过）</span>
                        <div class="aa-row" style="gap:6px;">
                          <input id="aa-exblock-input" class="aa-input" style="width:190px;padding:3px 8px;font-size:11.5px;" type="text" placeholder="标签名或 /正则/ 回车..." />
                          <button type="button" class="aa-btn sm" data-aa-action="add-exblock-chip">添加</button>
                        </div>
                      </div>
                      <div id="aa-exblock-chips" class="aa-chip-box"></div>
                    </div>
                    <div>
                      <div class="aa-row" style="justify-content:space-between;margin-bottom:5px;">
                        <span class="aa-muted" style="font-size:11.5px;color:#cbd5e1;"><b>排除变量名</b>（净化变量时跳过指定键名或前缀如 <code>prompt</code>、<code>sys_*</code>；已内置跳过 <code>VOID*</code>）</span>
                        <div class="aa-row" style="gap:6px;">
                          <input id="aa-exvar-input" class="aa-input" style="width:190px;padding:3px 8px;font-size:11.5px;" type="text" placeholder="变量名或前缀* 回车..." />
                          <button type="button" class="aa-btn sm" data-aa-action="add-exvar-chip">添加</button>
                        </div>
                      </div>
                      <div id="aa-exvar-chips" class="aa-chip-box"></div>
                    </div>
                  </div>
                </details>
              </div>

              <div class="aa-row" style="justify-content:space-between;">
                <div class="aa-row">
                  <button type="button" class="aa-btn primary" data-aa-action="run-latest">${ic.sync} 重配最新回复</button>
                  <button type="button" class="aa-btn" data-aa-action="sanitize-vars" title="立刻扫描并净化当前楼层变量中的古风词（默认不碰聊天级变量，仅改文本值，不动键名与结构），并刷新状态栏显示">${ic.wand} 净化当前变量</button>
                  <button type="button" class="aa-btn danger" data-aa-action="revert">${ic.undo} 撤回上次替换</button>
                </div>
                <div class="aa-row" style="flex:1;min-width:240px;justify-content:flex-end;">
                  <input id="aa-test-input" class="aa-input" style="flex:1;min-width:150px;max-width:340px;padding:6px 10px;" type="text" placeholder="快速试跑：贴一句正文按回车..." />
                  <button type="button" class="aa-btn" data-aa-action="test">${ic.play} 试跑</button>
                </div>
              </div>
              <div id="aa-action-feedback" class="aa-subbox" style="display:none;margin-top:0;font-size:12px;line-height:1.5;"></div>
              <div id="aa-test-output" class="aa-test-scroll" style="display:none;"></div>
            </div>

            <div class="aa-gen-logs">
              <div class="aa-row" style="justify-content:space-between;margin-bottom:8px;flex-shrink:0;">
                <span class="aa-sec-title">本轮精准替换记录 <span class="aa-muted" style="font-weight:400;">（仅展示最新 1 楼，点击展开每一处改前/改后对比）</span></span>
              </div>
              <div id="aa-history" class="aa-scroll-pane"></div>
            </div>
          </div>

          <div class="aa-sec" data-aa-sec="mistake">
            <div class="aa-item">
              <div class="aa-row" style="justify-content:space-between;margin-bottom:10px;">
                <span class="aa-sec-title"><span class="aa-step-num">1</span> 正文对比与原句反推</span>
                <button type="button" class="aa-btn sm primary" data-aa-action="load-latest-mistake">${ic.sync} 一键载入最新 AI 楼层</button>
              </div>
              <div class="aa-grid-2">
                <div>
                  <div class="aa-muted" style="margin-bottom:4px;">当前正文（含误杀或叠字）：</div>
                  <textarea id="aa-mk-mistaken" class="aa-textarea" rows="4" placeholder="贴入含误杀的正文，或点右上角载入最新 AI 楼层..."></textarea>
                </div>
                <div>
                  <div class="aa-muted" style="margin-bottom:4px;">期望正文（点下方红绿块还原，或直接手改）：</div>
                  <textarea id="aa-mk-expected" class="aa-textarea" rows="4" placeholder="在下方点选原词还原，或直接把这里改对..."></textarea>
                </div>
              </div>
              <div class="aa-row" style="margin-top:10px;">
                <button type="button" class="aa-btn primary" data-aa-action="analyze-mistake">${ic.wand} 分析差异并生成防误杀方案</button>
                <button type="button" class="aa-btn" data-aa-action="scan-mistake">刷新对比 / 扫描可疑词</button>
                <button type="button" class="aa-btn sm" data-aa-action="toggle-mistake-view" id="aa-mk-view-toggle" style="display:none;">切换视图</button>
              </div>
              <div id="aa-mk-preview-bar" class="aa-muted" style="margin-top:8px;font-size:11.5px;"></div>
              <div id="aa-mk-preview" class="aa-subbox aa-muted aa-diff-view">点击右上角「一键载入最新 AI 楼层」即可直接看到 Git 风格红绿对比...</div>
              <div id="aa-mk-candidates" class="aa-subbox" style="display:none;"></div>
            </div>
            <div class="aa-item">
              <div class="aa-sec-title" style="margin-bottom:8px;"><span class="aa-step-num">2</span> 智能修复方案（修改内置规则自动留存历史）</div>
              <div id="aa-mk-analysis" class="aa-muted">在右侧框把期望正文改对后，点击「分析差异并生成防误杀方案」。</div>
            </div>
          </div>

          <div class="aa-sec aa-sec-split" data-aa-sec="builtin">
            <div style="flex-shrink:0;">
              <div class="aa-row" style="margin-bottom:8px;">
                <input id="aa-builtin-search" class="aa-input" style="flex:1;min-width:160px;" type="text" placeholder="搜索规则名、正则或替换词..." />
                <select id="aa-builtin-filter" class="aa-select" style="width:auto;">
                  <option value="all">全部内置规则</option>
                  <option value="enabled">仅看已启用</option>
                  <option value="disabled">仅看已禁用</option>
                  <option value="modified">仅看已修改</option>
                  <option value="has-history">仅看有修改历史</option>
                </select>
                <button type="button" class="aa-btn danger" id="aa-btn-toggle-all-builtin" data-aa-action="toggle-all-builtin">一键关闭内置规则</button>
              </div>
              <div id="aa-builtin-closed-banner" class="aa-subbox" style="display:none;margin-top:0;margin-bottom:8px;border-color:rgba(251,191,36,0.36);background:rgba(251,191,36,0.09);color:#fde68a;font-size:12px;">
                <div class="aa-row" style="justify-content:space-between;">
                  <span id="aa-builtin-closed-text">当前已一键关闭全部内置规则，仅保留「自定义」规则生效（原有的单条禁用、改写与历史记录均完好保留）。</span>
                  <button type="button" class="aa-btn sm primary" data-aa-action="toggle-all-builtin">恢复开启内置规则</button>
                </div>
              </div>
              <div id="aa-builtin-stats" class="aa-muted" style="margin-bottom:6px;"></div>
            </div>
            <div id="aa-builtin-list" class="aa-scroll-pane"></div>
          </div>

          <div class="aa-sec" data-aa-sec="custom">
            <div class="aa-item" style="margin-bottom:12px;">
              <div class="aa-row" style="justify-content:space-between;margin-bottom:10px;">
                <div class="aa-sec-title" id="aa-custom-form-title">新增自定义规则</div>
                <button type="button" class="aa-btn sm danger" id="aa-btn-toggle-all-custom" data-aa-action="toggle-all-custom">一键关闭自定义规则</button>
              </div>
              <div class="aa-grid-2" style="margin-bottom:8px;">
                <div>
                  <div class="aa-muted" style="margin-bottom:4px;">匹配词或正则（如 <code>九转金丹</code> 或 <code>/炼丹炉|丹炉/g</code>）</div>
                  <input id="aa-cf-find" class="aa-input mono" type="text" placeholder="必填" />
                </div>
                <div>
                  <div class="aa-muted" style="margin-bottom:4px;">替换词（留空表示删除该词）</div>
                  <input id="aa-cf-replace" class="aa-input" type="text" placeholder="例：高阶魔药" />
                </div>
              </div>
              <div class="aa-row" style="margin-bottom:10px;">
                <input id="aa-cf-name" class="aa-input" style="flex:1;min-width:160px;" type="text" placeholder="规则名称（可选，留空自动生成）" />
                <label class="aa-switch-card" style="padding:5px 10px;">
                  <span class="aa-switch-label">正则模式</span>
                  <span class="aa-switch"><input type="checkbox" id="aa-cf-regex" /><span class="aa-slider"></span></span>
                </label>
              </div>
              <div class="aa-row">
                <button type="button" class="aa-btn primary" data-aa-action="custom-submit" id="aa-cf-submit-btn">添加自定义规则</button>
                <button type="button" class="aa-btn" data-aa-action="custom-cancel" id="aa-cf-cancel-btn" style="display:none;">取消编辑</button>
                <span id="aa-cf-msg" class="aa-muted"></span>
              </div>
            </div>
            <div id="aa-custom-closed-banner" class="aa-subbox" style="display:none;margin-top:0;margin-bottom:10px;border-color:rgba(251,191,36,0.36);background:rgba(251,191,36,0.09);color:#fde68a;font-size:12px;">
              <div class="aa-row" style="justify-content:space-between;">
                <span>当前已一键关闭全部自定义规则（原有的单条启用/禁用状态均完好保留）。</span>
                <button type="button" class="aa-btn sm primary" data-aa-action="toggle-all-custom">恢复开启自定义规则</button>
              </div>
            </div>
            <div id="aa-custom-mode-banner" class="aa-subbox" style="display:none;margin-top:0;margin-bottom:10px;border-color:rgba(52,211,153,0.32);background:rgba(52,211,153,0.09);color:#6ee7b7;font-size:12px;">
              <div class="aa-row" style="justify-content:space-between;">
                <span id="aa-custom-mode-text">当前仅运行自定义规则（全部 ${RULE_COUNT} 条内置规则已关闭）</span>
                <button type="button" class="aa-btn sm primary" data-aa-action="toggle-all-builtin">恢复开启内置规则</button>
              </div>
            </div>
            <div class="aa-row" style="margin-bottom:8px;">
              <input id="aa-custom-search" class="aa-input" style="flex:1;min-width:160px;" type="text" placeholder="搜索规则名、匹配词/正则或替换词..." />
              <select id="aa-custom-filter" class="aa-select" style="width:auto;">
                <option value="all">全部自定义规则</option>
                <option value="enabled">仅看已启用</option>
                <option value="disabled">仅看已禁用</option>
                <option value="regex">仅看正则模式</option>
                <option value="literal">仅看字面量</option>
              </select>
              <button type="button" class="aa-btn" id="aa-custom-clear-search" data-aa-action="custom-clear-search" style="display:none;">清空筛选</button>
            </div>
            <div id="aa-custom-stats" class="aa-muted" style="margin-bottom:6px;"></div>
            <div id="aa-custom-list"></div>
          </div>

          <div class="aa-sec" data-aa-sec="io">
            <div class="aa-item">
              <div class="aa-sec-title" style="margin-bottom:8px;">版本与规则库热更新 <span class="aa-muted" style="font-weight:400;">（5 分钟冷却缓存）</span></div>
              <div id="aa-update-summary" class="aa-muted" style="margin-bottom:10px;">当前脚本：${escHtml(SCRIPT_VERSION)} ｜ 正在后台静默检查远端版本与规则库...</div>
              <div class="aa-row">
                <button type="button" class="aa-btn" data-aa-action="check-update">${ic.sync} 强制检查更新与规则差异</button>
                <button type="button" class="aa-btn primary" data-aa-action="copy-update-import" id="aa-btn-copy-import" style="display:none;">复制新版 import 代码</button>
                <button type="button" class="aa-btn" data-aa-action="hot-reload-update" id="aa-btn-hot-reload" style="display:none;">立即热更新并固定新版</button>
                <button type="button" class="aa-btn primary" data-aa-action="sync-host-script" id="aa-btn-sync-host-script" style="display:none;">将当前 ${escHtml(SCRIPT_VERSION)} 固定到酒馆脚本</button>
                <button type="button" class="aa-btn" data-aa-action="toggle-rule-diff" id="aa-btn-toggle-diff" style="display:none;">展开规则增删改明细</button>
              </div>
              <div id="aa-update-hint" class="aa-muted" style="margin-top:8px;"></div>
              <div id="aa-update-diff-box" class="aa-subbox" style="display:none;"></div>
            </div>

            <div class="aa-item">
              <div class="aa-sec-title" style="margin-bottom:6px;">导出备份与分享</div>
              <div class="aa-muted" style="margin-bottom:10px;">一键打包你的开关、白名单、内置规则改写/历史栈以及全部自定义规则。</div>
              <div class="aa-row">
                <button type="button" class="aa-btn primary" data-aa-action="export-file">导出为 .json 文件</button>
                <button type="button" class="aa-btn" data-aa-action="export-copy">复制配置 JSON</button>
              </div>
            </div>

            <div class="aa-item">
              <div class="aa-sec-title" style="margin-bottom:8px;">导入配置 <span class="aa-muted" style="font-weight:400;">（选文件自动生成白话变更清单，确认后再写入）</span></div>
              <div class="aa-row" style="margin-bottom:8px;">
                <input type="file" id="aa-import-file" accept=".json" style="display:none;" />
                <button type="button" class="aa-btn primary" data-aa-action="pick-import-file">选择 .json 文件并预览</button>
                <select id="aa-import-mode" class="aa-select" style="width:auto;">
                  <option value="merge">合并导入（保留现有白名单与自定义规则）</option>
                  <option value="replace">覆盖导入（完全替换为导入配置）</option>
                </select>
                <button type="button" class="aa-btn sm" data-aa-action="toggle-import-raw" id="aa-toggle-import-raw">粘贴 / 查看源码</button>
                <span id="aa-import-file-tag" class="aa-file-tag" style="display:none;"></span>
              </div>
              <div id="aa-import-raw-wrap" style="display:none;margin-bottom:8px;">
                <textarea id="aa-import-text" class="aa-textarea mono" rows="4" placeholder="在此粘贴配置 JSON（同时兼容本地工作台分享补丁），粘贴后点击下方「解析并预览差异」..."></textarea>
                <div class="aa-row" style="margin-top:6px;">
                  <button type="button" class="aa-btn sm" data-aa-action="import-preview">解析并预览差异</button>
                  <span class="aa-muted">原始 JSON 源码仅供粘贴或排查，解析后会自动收起。</span>
                </div>
              </div>
              <div id="aa-import-preview-box" class="aa-subbox" style="display:none;"></div>
              <div class="aa-row" style="margin-top:10px;">
                <button type="button" class="aa-btn primary" data-aa-action="import-confirm" id="aa-import-confirm-btn" style="display:none;" disabled>确认并应用以上导入变更</button>
                <span id="aa-import-msg" class="aa-muted">选择导出文件或分享补丁后，将用清晰的白话展示每项改动，确认无误再应用。</span>
              </div>
            </div>

            <div class="aa-item" style="border-color:rgba(248,113,113,0.28);">
              <div class="aa-sec-title" style="margin-bottom:6px;color:#fca5a5;">恢复出厂默认</div>
              <div class="aa-row">
                <button type="button" class="aa-btn danger" data-aa-action="reset-all" id="aa-reset-btn">恢复出厂默认设置</button>
                <span class="aa-muted">两步确认防误触：将清空白名单、自定义规则与内置规则改写。</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    let savedPillTimer = null;
    const flashSaved = () => {
      const pill = overlay.querySelector('#aa-saved-pill');
      if (!pill) return;
      pill.classList.add('show');
      if (savedPillTimer) clearTimeout(savedPillTimer);
      savedPillTimer = setTimeout(() => {
        if (pill && pill.isConnected) pill.classList.remove('show');
      }, 1600);
    };

    let actionFeedbackTimer = null;
    const showActionFeedback = (tone, message) => {
      if (!overlay || !overlay.isConnected) return;
      const box = overlay.querySelector('#aa-action-feedback');
      if (!box) return;
      const palette = {
        ok: { color: '#6ee7b7', border: 'rgba(52,211,153,0.34)', bg: 'rgba(52,211,153,0.1)' },
        warn: { color: '#fde68a', border: 'rgba(251,191,36,0.36)', bg: 'rgba(251,191,36,0.1)' },
        info: { color: '#bfdbfe', border: 'rgba(91,140,255,0.32)', bg: 'rgba(91,140,255,0.1)' }
      }[tone] || { color: '#cbd5e1', border: 'rgba(148,163,184,0.28)', bg: 'rgba(255,255,255,0.04)' };
      box.style.display = 'block';
      box.style.color = palette.color;
      box.style.borderColor = palette.border;
      box.style.background = palette.bg;
      box.textContent = message;
      if (actionFeedbackTimer) clearTimeout(actionFeedbackTimer);
      actionFeedbackTimer = setTimeout(() => {
        if (box && box.isConnected) box.style.display = 'none';
      }, 5500);
    };

    const renderWhitelistChips = () => {
      const box = overlay.querySelector('#aa-wl-chips');
      if (!box) return;
      if (config.whitelist.length === 0) {
        box.innerHTML = '<span class="aa-muted" style="font-size:11.5px;">暂无白名单词（例如：午后茶会、同僚、角色专有名词）</span>';
        return;
      }
      box.innerHTML = config.whitelist
        .map(
          w =>
            `<span class="aa-chip">${escHtml(w)}<button type="button" class="aa-chip-x" data-aa-action="remove-wl-chip" data-aa-word="${escHtml(w)}" title="移除">×</button></span>`
        )
        .join('');
    };

    const renderExcludeChips = () => {
      const sum = overlay.querySelector('#aa-ex-summary');
      if (sum) {
        sum.textContent = `高级排除项（排除块/标签 ${config.excludeBlocks.length} · 排除变量名 ${config.excludeVarKeys.length}）`;
      }
      const bBox = overlay.querySelector('#aa-exblock-chips');
      if (bBox) {
        if (config.excludeBlocks.length === 0) {
          bBox.innerHTML = '<span class="aa-muted" style="font-size:11px;">暂无自定义排除块（已内置思考链标签，支持填标签名如 summary / 小剧场 或 /正则/）</span>';
        } else {
          bBox.innerHTML = config.excludeBlocks
            .map(
              item =>
                `<span class="aa-chip">${escHtml(item.startsWith('/') ? item : `<${item}>`)}<button type="button" class="aa-chip-x" data-aa-action="remove-exblock-chip" data-aa-val="${escHtml(item)}" title="移除">×</button></span>`
            )
            .join('');
        }
      }
      const vBox = overlay.querySelector('#aa-exvar-chips');
      if (vBox) {
        if (config.excludeVarKeys.length === 0) {
          vBox.innerHTML = '<span class="aa-muted" style="font-size:11px;">暂无额外排除变量名（已默认关闭聊天级变量扫描并内置跳过 VOID*）</span>';
        } else {
          vBox.innerHTML = config.excludeVarKeys
            .map(
              item =>
                `<span class="aa-chip">${escHtml(item)}<button type="button" class="aa-chip-x" data-aa-action="remove-exvar-chip" data-aa-val="${escHtml(item)}" title="移除">×</button></span>`
            )
            .join('');
        }
      }
    };

    const syncGeneralInputs = () => {
      overlay.querySelector('#aa-enabled').checked = config.enabled;
      const ml = overlay.querySelector('#aa-master-label');
      if (ml) {
        ml.textContent = config.enabled ? '运行中' : '已暂停';
        ml.style.color = config.enabled ? '#6ee7b7' : '#93a1b8';
      }
      const biEl = overlay.querySelector('#aa-builtin-enabled');
      if (biEl) biEl.checked = config.builtinEnabled;
      const cuEl = overlay.querySelector('#aa-custom-enabled');
      if (cuEl) cuEl.checked = config.customEnabled;
      overlay.querySelector('#aa-protect').checked = config.protectCodeAndTags;
      overlay.querySelector('#aa-swipe').checked = config.handleSwipe;
      overlay.querySelector('#aa-think').checked = config.skipThinkBlock;
      overlay.querySelector('#aa-toast').checked = config.showToast;
      overlay.querySelector('#aa-sanitize-vars').checked = config.sanitizeVariables;
      const chatVarEl = overlay.querySelector('#aa-sanitize-chat-vars');
      if (chatVarEl) chatVarEl.checked = config.sanitizeChatVariables;
      renderWhitelistChips();
      renderExcludeChips();
    };

    const readGeneralDraft = () => ({
      ...config,
      enabled: Boolean(overlay.querySelector('#aa-enabled')?.checked),
      builtinEnabled: overlay.querySelector('#aa-builtin-enabled')
        ? Boolean(overlay.querySelector('#aa-builtin-enabled').checked)
        : config.builtinEnabled,
      customEnabled: overlay.querySelector('#aa-custom-enabled')
        ? Boolean(overlay.querySelector('#aa-custom-enabled').checked)
        : config.customEnabled,
      protectCodeAndTags: Boolean(overlay.querySelector('#aa-protect')?.checked),
      handleSwipe: Boolean(overlay.querySelector('#aa-swipe')?.checked),
      skipThinkBlock: Boolean(overlay.querySelector('#aa-think')?.checked),
      showToast: Boolean(overlay.querySelector('#aa-toast')?.checked),
      sanitizeVariables: Boolean(overlay.querySelector('#aa-sanitize-vars')?.checked),
      sanitizeChatVariables: Boolean(overlay.querySelector('#aa-sanitize-chat-vars')?.checked),
      whitelist: [...config.whitelist],
      excludeBlocks: [...config.excludeBlocks],
      excludeVarKeys: [...config.excludeVarKeys]
    });

    const addExcludeBlocksFromInput = () => {
      const inp = overlay.querySelector('#aa-exblock-input');
      if (!inp) return;
      const raw = String(inp.value || '').trim();
      if (!raw) return;
      // 若整段像 /regex/flags 字面量，按单条解析，否则按逗号/换行拆分多个标签名
      const items = raw.startsWith('/') && raw.lastIndexOf('/') > 0
        ? [raw]
        : raw.split(/[\r\n,，、]+/).map(s => s.trim()).filter(Boolean);
      const valid = [];
      const invalid = [];
      for (const it of items) {
        const norm = normalizeExcludeBlockEntry(it);
        if (norm) valid.push(norm);
        else invalid.push(it);
      }
      if (invalid.length > 0) {
        showActionFeedback('warn', `以下排除块格式无效（标签名不得含空格/引号，正则须合法且不匹配空串）：${invalid.join('、')}`);
      }
      if (valid.length === 0) return;
      const res = mutateConfig(latest => ({
        ...latest,
        excludeBlocks: Array.from(new Set([...latest.excludeBlocks, ...valid]))
      }));
      inp.value = '';
      renderExcludeChips();
      if (res.saved) flashSaved();
    };

    const addExcludeVarKeysFromInput = () => {
      const inp = overlay.querySelector('#aa-exvar-input');
      if (!inp) return;
      const raw = String(inp.value || '').trim();
      if (!raw) return;
      const keys = raw.split(/[\r\n,，、]+/).map(s => s.trim()).filter(Boolean);
      if (keys.length === 0) return;
      const res = mutateConfig(latest => ({
        ...latest,
        excludeVarKeys: Array.from(new Set([...latest.excludeVarKeys, ...keys]))
      }));
      inp.value = '';
      renderExcludeChips();
      if (res.saved) flashSaved();
    };

    const addWhitelistWordsFromInput = () => {
      const inp = overlay.querySelector('#aa-wl-input');
      if (!inp) return;
      const raw = String(inp.value || '').trim();
      if (!raw) return;
      const words = raw.split(/[\r\n,，、]+/).map(s => s.trim()).filter(Boolean);
      if (words.length === 0) return;
      const res = mutateConfig(latest => ({
        ...latest,
        whitelist: Array.from(new Set([...latest.whitelist, ...words]))
      }));
      inp.value = '';
      renderWhitelistChips();
      renderHeaderAndTabs();
      if (res.saved) flashSaved();
    };

    const syncMasterToggleBtn = (btn, enabled, offLabel, onLabel) => {
      if (!btn) return;
      btn.textContent = enabled ? offLabel : onLabel;
      btn.classList.toggle('danger', enabled);
      btn.classList.toggle('primary', !enabled);
    };

    const renderHeaderAndTabs = () => {
      const disabledCount = config.disabledRules.filter(name => BUILTIN_MAP.has(name)).length;
      const overrideCount = Object.keys(config.ruleOverrides).filter(name => BUILTIN_MAP.has(name)).length;
      const activeBuiltin = config.builtinEnabled ? RULE_COUNT - disabledCount : 0;
      const enabledCustom = config.customRules.filter(r => r.enabled).length;
      const activeCustom = config.customEnabled ? enabledCustom : 0;
      const builtinSummary = config.builtinEnabled
        ? `内置 ${activeBuiltin}/${RULE_COUNT}`
        : `内置 已全关(0/${RULE_COUNT})`;
      const customSummary = config.customEnabled
        ? `自定义 ${activeCustom}`
        : `自定义 已全关(0/${config.customRules.length})`;
      overlay.querySelector('#aa-summary-badge').textContent =
        `${config.enabled ? '生效中' : '已暂停'} · 共 ${activeBuiltin + activeCustom} 条（${builtinSummary} · ${customSummary} · 改写 ${overrideCount} · 白名单 ${config.whitelist.length}）`;
      const builtinCntEl = overlay.querySelector('#aa-tab-builtin-cnt');
      if (builtinCntEl) {
        builtinCntEl.textContent = config.builtinEnabled ? String(RULE_COUNT) : '已关';
        builtinCntEl.classList.toggle('off', !config.builtinEnabled);
      }
      const customCntEl = overlay.querySelector('#aa-tab-custom-cnt');
      if (customCntEl) {
        customCntEl.textContent = config.customEnabled ? String(config.customRules.length) : '已关';
        customCntEl.classList.toggle('off', !config.customEnabled);
      }

      overlay.querySelectorAll('.aa-tab').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-aa-tab') === activeTab);
      });
      overlay.querySelectorAll('.aa-sec').forEach(sec => {
        sec.classList.toggle('active', sec.getAttribute('data-aa-sec') === activeTab);
      });
    };

    const renderDetailsHtml = details => {
      if (!details || details.length === 0) {
        return '<div class="aa-muted" style="padding:4px 0;">无具体替换明细</div>';
      }
      return details
        .map((d, idx) => {
          const toBadgeHtml = d.to === ''
            ? '<span class="aa-badge off">（删除）</span>'
            : `<ins class="aa-diff-ins">${escHtml(d.to)}</ins>`;
          const ctxInsHtml = d.to !== '' ? `<ins class="aa-diff-ins">${escHtml(d.to)}</ins>` : '';
          const ctxHtml = (d.contextBefore || d.contextAfter)
            ? `<div class="aa-muted" style="font-size:11px;margin-top:3px;line-height:1.6;">上下文：${escHtml(d.contextBefore)}<del class="aa-diff-del">${escHtml(d.from)}</del>${ctxInsHtml}${escHtml(d.contextAfter)}</div>`
            : '';
          const jumpBtn = !d.isCustom && BUILTIN_MAP.has(d.rule)
            ? `<button type="button" class="aa-btn sm" data-aa-action="jump-builtin" data-aa-name="${escHtml(d.rule)}">查看规则</button>`
            : d.isCustom && config.customRules.some(r => r.name === d.rule)
              ? `<button type="button" class="aa-btn sm" data-aa-action="jump-custom" data-aa-name="${escHtml(d.rule)}">查看规则</button>`
              : '';
          return `
            <div class="aa-detail-row">
              <div style="flex:1;min-width:220px;">
                <span class="aa-muted">#${idx + 1}</span>
                <del class="aa-diff-del">${escHtml(d.from)}</del>
                <span> → </span>
                ${toBadgeHtml}
                <span class="aa-badge" style="margin-left:6px;">${escHtml(d.isCustom ? '自定义:' + d.rule : d.rule)}</span>
                ${d.varPath ? `<span class="aa-badge warn aa-var-tag" style="margin-left:4px;">变量:${escHtml(d.varPath)}</span>` : ''}
                ${ctxHtml}
              </div>
              <div class="aa-row">
                <button type="button" class="aa-btn sm" data-aa-action="quick-whitelist" data-aa-word="${escHtml(d.from)}">+ 白名单</button>
                ${jumpBtn}
              </div>
            </div>
          `;
        })
        .join('');
    };

    const renderHistory = () => {
      const box = overlay.querySelector('#aa-history');
      if (!box) return;
      const latest = historyList[0];
      if (!latest) {
        box.innerHTML = '<div class="aa-empty">当前尚无本轮替换记录 · AI 回复或点击「重配最新回复」后会在这里展示最新 1 楼的红绿对比</div>';
        return;
      }
      const isOpen = expandedLogMessageId === latest.messageId;
      const details = Array.isArray(latest.details) ? latest.details : [];
      const timeStr = new Date(latest.timestamp).toLocaleTimeString();
      const summaryPairs = formatPairsPreview(details, 6) || '无明细';
      const floorTitle = latest.entryType === 'variables'
        ? (latest.messageId >= 0 ? `#${latest.messageId} 楼 · 变量` : '聊天变量')
        : `#${latest.messageId} 楼`;
      box.innerHTML = `
        <div class="aa-item" style="padding:8px 10px;margin-bottom:0;">
          <div class="aa-row" style="justify-content:space-between;cursor:pointer;" data-aa-action="toggle-log" data-aa-mid="${latest.messageId}">
            <div>
              <b>${escHtml(floorTitle)}</b>
              <span class="aa-badge ok" style="margin-left:4px;">共 ${latest.hitCount} 处</span>
              <span class="aa-muted" style="margin-left:6px;">${escHtml(timeStr)}</span>
              ${!isOpen ? `<span class="aa-muted" style="margin-left:8px;">${escHtml(summaryPairs)}</span>` : ''}
            </div>
            <button type="button" class="aa-btn sm" data-aa-action="toggle-log" data-aa-mid="${latest.messageId}">${isOpen ? '收起' : `展开全部 ${details.length} 处`}</button>
          </div>
          ${isOpen ? `<div style="margin-top:6px;">${renderDetailsHtml(details)}</div>` : ''}
        </div>
      `;
    };

    const renderBuiltinList = () => {
      syncMasterToggleBtn(
        overlay.querySelector('#aa-btn-toggle-all-builtin'),
        config.builtinEnabled,
        '一键关闭内置规则',
        '恢复开启内置规则'
      );
      const closedBanner = overlay.querySelector('#aa-builtin-closed-banner');
      if (closedBanner) {
        closedBanner.style.display = config.builtinEnabled ? 'none' : 'block';
        const closedText = overlay.querySelector('#aa-builtin-closed-text');
        if (closedText) {
          closedText.textContent = config.customEnabled
            ? '当前已一键关闭全部内置规则，仅保留「自定义」规则生效（原有的单条禁用、改写与历史记录均完好保留）。'
            : '当前已一键关闭全部内置规则（自定义规则也已关闭，原有的单条禁用、改写与历史记录均完好保留）。';
        }
      }

      const listBox = overlay.querySelector('#aa-builtin-list');
      const statsBox = overlay.querySelector('#aa-builtin-stats');
      if (!listBox || !statsBox) return;

      const prevScrollTop = listBox.scrollTop;
      let editDraft = null;
      let focusState = null;
      if (editingBuiltinName) {
        const curItem = listBox.querySelector('.aa-bi-regex')?.closest('.aa-item');
        if (curItem && curItem.getAttribute('data-aa-rule') === editingBuiltinName) {
          const reEl = curItem.querySelector('.aa-bi-regex');
          const repEl = curItem.querySelector('.aa-bi-replace');
          const activeEl = doc.activeElement;
          if (activeEl === reEl || activeEl === repEl) {
            focusState = {
              selector: activeEl === reEl ? '.aa-bi-regex' : '.aa-bi-replace',
              start: typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null,
              end: typeof activeEl.selectionEnd === 'number' ? activeEl.selectionEnd : null
            };
          }
          editDraft = {
            ruleName: editingBuiltinName,
            regex: reEl?.value ?? null,
            replace: repEl?.value ?? null,
            err: curItem.querySelector('.aa-bi-err')?.textContent ?? ''
          };
        }
      }

      const disabledSet = new Set(config.disabledRules);
      const kw = builtinSearch.trim().toLowerCase();

      const matched = COMPILED_RULES.filter(r => {
        const isDisabled = disabledSet.has(r.name);
        const ov = config.ruleOverrides[r.name];
        const hist = config.ruleHistory[r.name] || [];
        const curRegex = ov ? ov.findRegex : r.findRegex;
        const curRep = ov ? ov.replaceString : r.replaceString;

        if (builtinFilter === 'enabled' && isDisabled) return false;
        if (builtinFilter === 'disabled' && !isDisabled) return false;
        if (builtinFilter === 'modified' && !ov) return false;
        if (builtinFilter === 'has-history' && hist.length === 0) return false;
        if (!kw) return true;
        return (
          r.name.toLowerCase().includes(kw) ||
          r.file.toLowerCase().includes(kw) ||
          curRegex.toLowerCase().includes(kw) ||
          curRep.toLowerCase().includes(kw)
        );
      });

      const limit = kw || builtinFilter !== 'all' ? matched.length : Math.min(matched.length, 100);
      const baseStats =
        limit < matched.length
          ? `共匹配 ${matched.length} 条（当前展示前 ${limit} 条，输入关键词可即时检索全部 ${RULE_COUNT} 条）`
          : `共匹配 ${matched.length} 条`;
      statsBox.textContent = config.builtinEnabled
        ? baseStats
        : config.customEnabled
          ? `${baseStats} ｜ 内置规则总开关已关闭（仅自定义规则生效）`
          : `${baseStats} ｜ 内置与自定义规则总开关均已关闭`;

      if (matched.length === 0) {
        listBox.innerHTML = '<div class="aa-muted">没有匹配的内置规则。</div>';
        return;
      }

      listBox.innerHTML = matched
        .slice(0, limit)
        .map(r => {
          const isDisabled = disabledSet.has(r.name);
          const ov = config.ruleOverrides[r.name];
          const hist = config.ruleHistory[r.name] || [];
          const curRegex = ov ? ov.findRegex : r.findRegex;
          const curRep = ov ? ov.replaceString : r.replaceString;
          const isEditing = editingBuiltinName === r.name;
          const isHistOpen = expandedHistoryRule === r.name;

          const statusBadge = !config.builtinEnabled
            ? isDisabled
              ? '<span class="aa-badge off">已禁用 · 总关</span>'
              : ov
                ? '<span class="aa-badge warn">已修改</span><span class="aa-badge off">内置总关</span>'
                : '<span class="aa-badge off">内置总关（暂不生效）</span>'
            : isDisabled
              ? '<span class="aa-badge off">已禁用</span>'
              : ov
                ? '<span class="aa-badge warn">已修改</span>'
                : '<span class="aa-badge">默认启用</span>';

          const editBlock = isEditing
            ? `
              <div class="aa-subbox">
                <div class="aa-muted" style="margin-bottom:3px;">正则（如 <code>/原词/g</code>）：</div>
                <input class="aa-input aa-bi-regex" type="text" value="${escHtml(curRegex)}" style="margin-bottom:6px;" />
                <div class="aa-muted" style="margin-bottom:3px;">替换词（留空表示删除）：</div>
                <input class="aa-input aa-bi-replace" type="text" value="${escHtml(curRep)}" style="margin-bottom:6px;" />
                <div class="aa-row">
                  <button type="button" class="aa-btn primary sm" data-aa-action="builtin-save-edit" data-aa-name="${escHtml(r.name)}">保存修改（自动留存历史）</button>
                  <button type="button" class="aa-btn sm" data-aa-action="builtin-cancel-edit">取消</button>
                  <span class="aa-muted aa-bi-err" style="color:#ff8b84;"></span>
                </div>
              </div>`
            : '';

          const histBlock = isHistOpen && hist.length > 0
            ? `
              <div class="aa-subbox">
                <div class="aa-muted" style="margin-bottom:4px;">修改历史（点击即可回退到该版本，当前版本会自动备份）：</div>
                ${hist
                  .map(
                    (h, idx) => `
                  <div class="aa-row" style="justify-content:space-between;padding:4px 0;border-top:1px solid #1e2833;">
                    <div style="flex:1;min-width:200px;">
                      <code>${escHtml(h.findRegex)}</code> → <b>${escHtml(h.replaceString === '' ? '(空)' : h.replaceString)}</b>
                      <div class="aa-muted" style="font-size:11px;">${escHtml(h.note || '历史快照')} · ${escHtml(h.savedAt.slice(0, 19).replace('T', ' '))}</div>
                    </div>
                    <button type="button" class="aa-btn sm" data-aa-action="builtin-revert-hist" data-aa-name="${escHtml(r.name)}" data-aa-idx="${idx}">回退到此版</button>
                  </div>`
                  )
                  .join('')}
              </div>`
            : '';

          return `
            <div class="aa-item" data-aa-rule="${escHtml(r.name)}">
              <div class="aa-row" style="justify-content:space-between;">
                <div class="aa-row">
                  <b>${escHtml(r.name)}</b>
                  ${statusBadge}
                </div>
                <div class="aa-row">
                  <button type="button" class="aa-btn sm" data-aa-action="builtin-toggle" data-aa-name="${escHtml(r.name)}">${isDisabled ? '启用' : '禁用'}</button>
                  <button type="button" class="aa-btn sm" data-aa-action="builtin-edit" data-aa-name="${escHtml(r.name)}">编辑</button>
                  ${hist.length > 0 ? `<button type="button" class="aa-btn sm" data-aa-action="builtin-history" data-aa-name="${escHtml(r.name)}">历史 (${hist.length})</button>` : ''}
                  ${ov ? `<button type="button" class="aa-btn sm danger" data-aa-action="builtin-restore" data-aa-name="${escHtml(r.name)}">还原默认</button>` : ''}
                </div>
              </div>
              <div style="margin-top:5px;"><code>${escHtml(curRegex)}</code> → <b>${escHtml(curRep === '' ? '(空)' : curRep)}</b></div>
              ${editBlock}
              ${histBlock}
            </div>
          `;
        })
        .join('');

      if (editDraft) {
        const nextItem = [...listBox.querySelectorAll('.aa-item')].find(
          el => el.getAttribute('data-aa-rule') === editDraft.ruleName
        );
        if (nextItem) {
          const reInp = nextItem.querySelector('.aa-bi-regex');
          const repInp = nextItem.querySelector('.aa-bi-replace');
          const errEl = nextItem.querySelector('.aa-bi-err');
          if (reInp && editDraft.regex !== null) reInp.value = editDraft.regex;
          if (repInp && editDraft.replace !== null) repInp.value = editDraft.replace;
          if (errEl && editDraft.err) errEl.textContent = editDraft.err;
          if (focusState) {
            const targetInp = nextItem.querySelector(focusState.selector);
            if (targetInp && typeof targetInp.focus === 'function') {
              targetInp.focus();
              if (
                focusState.start !== null &&
                focusState.end !== null &&
                typeof targetInp.setSelectionRange === 'function'
              ) {
                try {
                  targetInp.setSelectionRange(focusState.start, focusState.end);
                } catch {
                  // ignore
                }
              }
            }
          }
        }
      }
      listBox.scrollTop = prevScrollTop;
    };

    const resetCustomSearch = () => {
      customSearch = '';
      customFilter = 'all';
      const searchEl = overlay.querySelector('#aa-custom-search');
      const filterEl = overlay.querySelector('#aa-custom-filter');
      if (searchEl) searchEl.value = '';
      if (filterEl) filterEl.value = 'all';
    };

    const resetCustomForm = () => {
      editingCustomId = null;
      overlay.querySelector('#aa-custom-form-title').textContent = '新增自定义规则';
      overlay.querySelector('#aa-cf-submit-btn').textContent = '添加自定义规则';
      overlay.querySelector('#aa-cf-cancel-btn').style.display = 'none';
      overlay.querySelector('#aa-cf-find').value = '';
      overlay.querySelector('#aa-cf-replace').value = '';
      overlay.querySelector('#aa-cf-name').value = '';
      overlay.querySelector('#aa-cf-regex').checked = false;
      overlay.querySelector('#aa-cf-msg').textContent = '';
    };

    const renderCustomList = () => {
      syncMasterToggleBtn(
        overlay.querySelector('#aa-btn-toggle-all-custom'),
        config.customEnabled,
        '一键关闭自定义规则',
        '恢复开启自定义规则'
      );
      const customClosedBanner = overlay.querySelector('#aa-custom-closed-banner');
      if (customClosedBanner) {
        customClosedBanner.style.display = config.customEnabled ? 'none' : 'block';
      }
      const customBanner = overlay.querySelector('#aa-custom-mode-banner');
      if (customBanner) {
        customBanner.style.display = config.builtinEnabled ? 'none' : 'block';
        customBanner.style.borderColor = config.customEnabled ? 'rgba(52,211,153,0.32)' : 'rgba(251,191,36,0.36)';
        customBanner.style.background = config.customEnabled ? 'rgba(52,211,153,0.09)' : 'rgba(251,191,36,0.09)';
        customBanner.style.color = config.customEnabled ? '#6ee7b7' : '#fde68a';
        const modeText = overlay.querySelector('#aa-custom-mode-text');
        if (modeText) {
          modeText.textContent = config.customEnabled
            ? `当前仅运行自定义规则（全部 ${RULE_COUNT} 条内置规则已关闭）`
            : `全部 ${RULE_COUNT} 条内置规则与自定义规则当前均已关闭（暂不会执行任何替换）`;
        }
      }

      const allCustom = Array.isArray(config.customRules) ? config.customRules : [];
      const isFiltered = Boolean(customSearch.trim()) || customFilter !== 'all';
      const clearBtn = overlay.querySelector('#aa-custom-clear-search');
      if (clearBtn) {
        clearBtn.style.display = isFiltered ? '' : 'none';
      }

      const statsBox = overlay.querySelector('#aa-custom-stats');
      const box = overlay.querySelector('#aa-custom-list');
      if (!box) return;
      if (allCustom.length === 0) {
        if (statsBox) {
          if (isFiltered) {
            statsBox.textContent = '当前暂无自定义规则（可清空筛选或在上方直接新增）';
          } else {
            statsBox.textContent = config.customEnabled ? '' : '自定义规则总开关已关闭';
          }
        }
        box.innerHTML = '<div class="aa-empty">尚未添加自定义规则 · 可在上方直接新增词条，或在「同步与备份」导入他人分享的配置</div>';
        return;
      }

      const matched = filterCustomRules(allCustom, customSearch, customFilter);
      const enabledCount = allCustom.filter(r => r.enabled).length;
      const disabledCount = allCustom.length - enabledCount;
      if (statsBox) {
        const baseStats = isFiltered
          ? `共匹配 ${matched.length} / ${allCustom.length} 条自定义规则（已启用 ${enabledCount} · 已禁用 ${disabledCount}）`
          : `共 ${allCustom.length} 条自定义规则（已启用 ${enabledCount} · 已禁用 ${disabledCount}）`;
        statsBox.textContent = config.customEnabled
          ? baseStats
          : `${baseStats} ｜ 自定义规则总开关已关闭`;
      }

      if (matched.length === 0) {
        box.innerHTML = `
          <div class="aa-empty">
            没有匹配的自定义规则 · 可尝试换个关键词或切换筛选条件
            <div style="margin-top:8px;">
              <button type="button" class="aa-btn sm" data-aa-action="custom-clear-search">清空筛选条件</button>
            </div>
          </div>`;
        return;
      }

      box.innerHTML = matched
        .map(r => {
          const statusBadge = !config.customEnabled
            ? r.enabled
              ? '<span class="aa-badge off">自定义总关（暂不生效）</span>'
              : '<span class="aa-badge off">已禁用 · 总关</span>'
            : `<span class="aa-badge ${r.enabled ? '' : 'off'}">${r.enabled ? '已启用' : '已禁用'}</span>`;
          return `
          <div class="aa-item">
            <div class="aa-row" style="justify-content:space-between;">
              <div class="aa-row">
                <b>${escHtml(r.name)}</b>
                <span class="aa-badge">${r.isRegex ? '正则' : '字面量'}</span>
                ${statusBadge}
              </div>
              <div class="aa-row">
                <button type="button" class="aa-btn sm" data-aa-action="custom-toggle" data-aa-id="${escHtml(r.id)}">${r.enabled ? '禁用' : '启用'}</button>
                <button type="button" class="aa-btn sm" data-aa-action="custom-edit" data-aa-id="${escHtml(r.id)}">编辑</button>
                <button type="button" class="aa-btn sm danger" data-aa-action="custom-delete" data-aa-id="${escHtml(r.id)}">删除</button>
              </div>
            </div>
            <div style="margin-top:5px;"><code>${escHtml(r.find)}</code> → <b>${escHtml(r.replace === '' ? '(空)' : r.replace)}</b></div>
          </div>`;
        })
        .join('');
    };

    const renderUpdateStatus = info => {
      const dot = overlay.querySelector('#aa-update-dot');
      const box = overlay.querySelector('#aa-update-summary');
      const hint = overlay.querySelector('#aa-update-hint');
      const copyBtn = overlay.querySelector('#aa-btn-copy-import');
      const reloadBtn = overlay.querySelector('#aa-btn-hot-reload');
      const syncHostBtn = overlay.querySelector('#aa-btn-sync-host-script');
      const diffBtn = overlay.querySelector('#aa-btn-toggle-diff');
      const diffBox = overlay.querySelector('#aa-update-diff-box');
      if (!box) return;

      if (!info) {
        box.innerHTML = `当前脚本：<b>${escHtml(SCRIPT_VERSION)}</b> ｜ 正在后台静默检查远端版本与规则库...`;
        if (dot) dot.style.display = 'none';
        return;
      }

      if (dot) dot.style.display = info.hasUpdate ? 'inline-block' : 'none';
      const latestLabel = info.latestVersion ? escHtml(info.latestVersion) : '暂无正式 Tag';
      const badgeHtml = info.hasUpdate
        ? '<span class="aa-badge warn">有新版本 / 规则变动</span>'
        : info.status === 'error'
          ? '<span class="aa-badge off">检查失败</span>'
          : '<span class="aa-badge ok">✓ 已是最新</span>';
      const chHtml = info.channel && info.channel !== 'none'
        ? ` <span class="aa-muted">通道：${escHtml(info.channel)}${info.fromCache ? '（缓存）' : ''}</span>`
        : '';
      const rd = info.ruleDiff;
      const diffLine = rd
        ? `<div class="aa-muted" style="margin-top:4px;">规则库对比：本地 ${rd.localCount} 条 vs 远端 ${rd.remoteCount} 条 ｜ 新增 <b>+${rd.added.length}</b> · 修改 <b>~${rd.modified.length}</b> · 删除 <b>-${rd.removed.length}</b>${rd.conflictCount > 0 ? ` · <span style="color:#f2cc60;">与本地修改冲突 ${rd.conflictCount} 条</span>` : ''}</div>`
        : '';

      box.innerHTML = `当前脚本：<b>${escHtml(info.currentVersion)}</b> ｜ 远端最新：<b>${latestLabel}</b> ${badgeHtml}${chHtml}${diffLine}`;

      if (copyBtn) copyBtn.style.display = info.hasUpdate ? '' : 'none';
      if (reloadBtn) {
        reloadBtn.style.display = info.hasUpdate ? '' : 'none';
        if (info.hasUpdate) {
          reloadBtn.textContent = `立即热更新并固定新版（@${info.targetRef || 'main'}）`;
        }
      }
      if (syncHostBtn) {
        const applyOlderHostState = older => {
          if (syncHostBtn.isConnected) {
            syncHostBtn.style.display = older && (!info || !info.hasUpdate) ? '' : 'none';
          }
        };
        if (typeof cachedOlderHost === 'boolean') {
          applyOlderHostState(cachedOlderHost);
        } else {
          detectOlderHostScript()
            .then(older => {
              cachedOlderHost = older;
              applyOlderHostState(older);
            })
            .catch(() => {});
        }
      }
      if (diffBtn) {
        diffBtn.style.display = rd && rd.hasRuleChanges ? '' : 'none';
        diffBtn.textContent = expandedRuleDiff ? '收起规则增删改明细' : '展开规则增删改明细';
      }
      if (hint) {
        hint.innerHTML = info.hasUpdate
          ? `最新加载代码：<code>${escHtml(info.importSnippet)}</code>`
          : escHtml(info.message || '');
      }

      if (diffBox) {
        if (rd && rd.hasRuleChanges && expandedRuleDiff) {
          const parts = [];
          if (rd.added.length > 0) {
            parts.push(`<div><b>新增规则（${rd.added.length}）：</b></div>` + rd.added.map(a => `<div class="aa-muted">+ ${escHtml(a.scriptName)}：<code>${escHtml(a.findRegex)}</code> → <b>${escHtml(a.replaceString || '(空)')}</b></div>`).join(''));
          }
          if (rd.modified.length > 0) {
            parts.push(`<div style="margin-top:6px;"><b>修改规则（${rd.modified.length}）：</b></div>` + rd.modified.map(m => `<div class="aa-muted">~ ${escHtml(m.scriptName)}${m.localConflict ? ' <span class="aa-badge warn">与本地冲突</span>' : ''}：<code>${escHtml(m.newFindRegex)}</code> → <b>${escHtml(m.newReplaceString || '(空)')}</b></div>`).join(''));
          }
          if (rd.removed.length > 0) {
            parts.push(`<div style="margin-top:6px;"><b>删除规则（${rd.removed.length}）：</b></div>` + rd.removed.map(x => `<div class="aa-muted">- ${escHtml(x.scriptName)}（${escHtml(x.file)}）</div>`).join(''));
          }
          diffBox.innerHTML = parts.join('');
          diffBox.style.display = 'block';
        } else {
          diffBox.style.display = 'none';
        }
      }
    };

    const runUpdateCheck = async (force = false) => {
      if (force) {
        cachedOlderHost = null;
        const box = overlay.querySelector('#aa-update-summary');
        if (box) box.textContent = `当前脚本：${SCRIPT_VERSION} ｜ 正在强制检查远端版本与规则差异...`;
      }
      const info = await checkForUpdates({ force, userConfig: config });
      lastUpdateInfo = info;
      if (overlay.isConnected) renderUpdateStatus(info);
    };

    const renderInlineDiffHtml = (beforeText, afterText, interactive = false) => {
      const segs = buildInlineDiffSegments(beforeText, afterText);
      if (interactive) lastDiffSegments = segs;
      return segs
        .map((seg, idx) => {
          if (seg.type === 'same') return escHtml(seg.text);
          const delHtml = seg.oldText ? `<del class="aa-diff-del">${escHtml(seg.oldText)}</del>` : '';
          const insHtml = seg.newText ? `<ins class="aa-diff-ins">${escHtml(seg.newText)}</ins>` : '';
          if (interactive) {
            return `<span class="aa-diff-pair" data-aa-action="pick-diff" data-aa-didx="${idx}" title="点击处理此处的替换差异">${delHtml}${insHtml}</span>`;
          }
          return `<span class="aa-diff-pair" style="cursor:default;">${delHtml}${insHtml}</span>`;
        })
        .join('');
    };

    const renderSuspectPreview = () => {
      const mistaken = String(overlay.querySelector('#aa-mk-mistaken')?.value || '');
      const expected = String(overlay.querySelector('#aa-mk-expected')?.value || '');
      const box = overlay.querySelector('#aa-mk-preview');
      const bar = overlay.querySelector('#aa-mk-preview-bar');
      const toggleBtn = overlay.querySelector('#aa-mk-view-toggle');
      const candBox = overlay.querySelector('#aa-mk-candidates');
      if (candBox) candBox.style.display = 'none';
      if (!mistaken) {
        if (bar) bar.textContent = '';
        if (toggleBtn) toggleBtn.style.display = 'none';
        box.textContent = '请先输入或载入正文。';
        return;
      }

      const hasOriginDiff = Boolean(
        loadedDiffBase &&
        loadedDiffBase.replacedText === mistaken &&
        loadedDiffBase.rawText !== mistaken
      );
      const hasEditDiff = Boolean(expected && expected !== mistaken);
      const canShowDiff = hasOriginDiff || hasEditDiff;

      let effectiveMode = mistakePreviewMode;
      if (effectiveMode === 'auto') {
        effectiveMode = canShowDiff ? 'diff' : 'suspect';
      } else if (effectiveMode === 'diff' && !canShowDiff) {
        effectiveMode = 'suspect';
      }

      if (toggleBtn) {
        if (canShowDiff) {
          toggleBtn.style.display = '';
          toggleBtn.textContent = effectiveMode === 'diff' ? '切到：盲猜扫描全部可疑词' : '切到：Git 红绿 Diff 对比';
        } else {
          toggleBtn.style.display = 'none';
        }
      }

      if (effectiveMode === 'diff') {
        if (hasEditDiff) {
          if (bar) {
            bar.innerHTML = '当前视图：<b>左右正文 Git Diff</b>（<span class="aa-diff-del">红色 = 修改前原文</span>　<span class="aa-diff-ins">绿色 = 修改后结果</span>）';
          }
          box.classList.remove('aa-muted');
          box.innerHTML = renderInlineDiffHtml(mistaken, expected, false);
          return;
        }
        if (hasOriginDiff) {
          if (bar) {
            bar.innerHTML = `当前视图：<b>第 #${loadedDiffBase.messageId} 楼真实替换 Git Diff</b>（<span class="aa-diff-del">红色 = AI 原文</span>　<span class="aa-diff-ins">绿色 = 替换后</span>，点击任意红绿块可一键还原或加白名单）`;
          }
          box.classList.remove('aa-muted');
          box.innerHTML = renderInlineDiffHtml(loadedDiffBase.rawText, loadedDiffBase.replacedText, true);
          return;
        }
      }

      if (bar) {
        bar.textContent = canShowDiff
          ? '当前视图：可疑替换词盲猜扫描（点右上切换按钮可切回 Git 红绿 Diff）'
          : '当前视图：可疑替换词扫描（未命中本会话替换原文；在右框修改任意文字后将自动显示 Git 红绿 Diff）';
      }
      const expEl = overlay.querySelector('#aa-mk-expected');
      if (expEl && !expEl.value.trim()) expEl.value = mistaken;
      lastSuspects = scanSuspectsInText(mistaken, config);
      if (lastSuspects.length === 0) {
        box.classList.add('aa-muted');
        box.textContent = config.builtinEnabled
          ? '未扫描到高匹配可疑替换词（仍可直接在右侧框手动修正期望文本，再点「分析差异」）。'
          : config.customEnabled
            ? '当前已关闭内置规则，仅自定义规则生效，因此不扫描内置替换可疑词（仍可在右侧框修正后点「分析差异」生成自定义规则）。'
            : '当前内置与自定义规则总开关均已关闭，因此不扫描内置替换可疑词（仍可在右侧框修正后点「分析差异」生成自定义规则）。';
        return;
      }
      box.classList.remove('aa-muted');
      let html = '';
      let cursor = 0;
      lastSuspects.forEach((s, idx) => {
        if (s.start > cursor) html += escHtml(mistaken.slice(cursor, s.start));
        const cls = s.highSuspicion ? 'aa-suspect' : 'aa-suspect low';
        html += `<mark class="${cls}" data-aa-action="pick-suspect" data-aa-idx="${idx}">${escHtml(mistaken.slice(s.start, s.end))}</mark>`;
        cursor = s.end;
      });
      if (cursor < mistaken.length) html += escHtml(mistaken.slice(cursor));
      box.innerHTML = html;
    };

    const refreshLoadedMistakePreview = () => {
      if (overlay.querySelector('#aa-mk-mistaken')?.value) {
        renderSuspectPreview();
      }
    };

    const renderAll = ({ skipBuiltin = false } = {}) => {
      renderHeaderAndTabs();
      renderHistory();
      if (!skipBuiltin) renderBuiltinList();
      renderCustomList();
      renderUpdateStatus(lastUpdateInfo);
      refreshLoadedMistakePreview();
    };

    syncGeneralInputs();
    renderAll();
    let panelSyncingFromStorage = false;
    activePanelSyncUi = () => {
      if (panelSyncingFromStorage) return;
      panelSyncingFromStorage = true;
      try {
        const activeEl = doc.activeElement;
        const isEditingBuiltinInput = Boolean(
          activeEl &&
          overlay.contains(activeEl) &&
          activeEl.classList &&
          (activeEl.classList.contains('aa-bi-regex') || activeEl.classList.contains('aa-bi-replace'))
        );
        syncGeneralInputs();
        renderAll({ skipBuiltin: isEditingBuiltinInput });
        if (pendingImportPreview || twoStep.isArmed('import-replace-confirm')) {
          disarmTwoStep('import-replace-confirm');
          if (pendingImportPreview && typeof runImportPreview === 'function') {
            runImportPreview({ collapseRaw: false, scrollIntoView: false });
          }
        }
      } finally {
        panelSyncingFromStorage = false;
      }
    };
    if (configLoadCorrupted) {
      showActionFeedback('warn', '检测到本地配置 JSON 损坏，已自动备份至浏览器存储并暂时载入默认设置。');
    }
    runUpdateCheck(false);

    const CHECKBOX_FIELD_MAP = {
      '#aa-enabled': 'enabled',
      '#aa-builtin-enabled': 'builtinEnabled',
      '#aa-custom-enabled': 'customEnabled',
      '#aa-protect': 'protectCodeAndTags',
      '#aa-swipe': 'handleSwipe',
      '#aa-think': 'skipThinkBlock',
      '#aa-toast': 'showToast',
      '#aa-sanitize-vars': 'sanitizeVariables',
      '#aa-sanitize-chat-vars': 'sanitizeChatVariables'
    };
    Object.entries(CHECKBOX_FIELD_MAP).forEach(([sel, field]) => {
      const el = overlay.querySelector(sel);
      if (el) {
        el.addEventListener('change', () => {
          const checked = Boolean(el.checked);
          const res = mutateConfig(latest => ({ ...latest, [field]: checked }));
          syncGeneralInputs();
          renderHeaderAndTabs();
          if (sel === '#aa-builtin-enabled' || sel === '#aa-custom-enabled') {
            renderBuiltinList();
            renderCustomList();
            refreshLoadedMistakePreview();
          }
          if (res.saved) flashSaved();
        });
      }
    });
    overlay.querySelector('#aa-wl-input').addEventListener('keydown', ev => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        addWhitelistWordsFromInput();
      }
    });
    overlay.querySelector('#aa-exblock-input')?.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        addExcludeBlocksFromInput();
      }
    });
    overlay.querySelector('#aa-exvar-input')?.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        addExcludeVarKeysFromInput();
      }
    });
    overlay.querySelector('#aa-test-input').addEventListener('keydown', ev => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        overlay.querySelector('[data-aa-action="test"]')?.click();
      }
    });
    overlay.querySelector('#aa-builtin-search').addEventListener('input', ev => {
      builtinSearch = ev.target.value || '';
      renderBuiltinList();
    });
    overlay.querySelector('#aa-builtin-filter').addEventListener('change', ev => {
      builtinFilter = ev.target.value || 'all';
      renderBuiltinList();
    });
    overlay.querySelector('#aa-custom-search')?.addEventListener('input', ev => {
      customSearch = ev.target.value || '';
      renderCustomList();
    });
    overlay.querySelector('#aa-custom-filter')?.addEventListener('change', ev => {
      customFilter = ev.target.value || 'all';
      renderCustomList();
    });
    overlay.querySelector('#aa-mk-expected').addEventListener('input', () => {
      if (overlay.querySelector('#aa-mk-mistaken')?.value) {
        mistakePreviewMode = 'auto';
        renderSuspectPreview();
      }
    });
    overlay.querySelector('#aa-mk-mistaken').addEventListener('input', () => {
      const val = overlay.querySelector('#aa-mk-mistaken')?.value || '';
      if (loadedDiffBase && loadedDiffBase.replacedText !== val) loadedDiffBase = null;
    });
    let loadedImportFileName = '';

    const setImportRawVisible = visible => {
      const wrap = overlay.querySelector('#aa-import-raw-wrap');
      const toggleBtn = overlay.querySelector('#aa-toggle-import-raw');
      if (wrap) wrap.style.display = visible ? 'block' : 'none';
      if (toggleBtn) toggleBtn.textContent = visible ? '收起源码' : '粘贴 / 查看源码';
    };

    const resetImportConfirmBtn = btn => {
      disarmTwoStep('import-replace-confirm');
      if (!btn) return;
      btn.disabled = true;
      btn.style.display = 'none';
      btn.classList.remove('danger', 'arming');
      btn.classList.add('primary');
    };

    const clearPendingImportPreview = ({ hidePreview = false } = {}) => {
      pendingImportPreview = null;
      pendingImportMeta = null;
      loadedImportFileName = '';
      const ftag = overlay.querySelector('#aa-import-file-tag');
      if (ftag) ftag.style.display = 'none';
      if (hidePreview) {
        const pvBox = overlay.querySelector('#aa-import-preview-box');
        if (pvBox) pvBox.style.display = 'none';
      }
      resetImportConfirmBtn(overlay.querySelector('#aa-import-confirm-btn'));
    };

    function runImportPreview({ collapseRaw = true, scrollIntoView = true } = {}) {
      const rawText = String(overlay.querySelector('#aa-import-text')?.value || '');
      const mode = overlay.querySelector('#aa-import-mode')?.value === 'replace' ? 'replace' : 'merge';
      const msgBox = overlay.querySelector('#aa-import-msg');
      const pvBox = overlay.querySelector('#aa-import-preview-box');
      const confirmBtn = overlay.querySelector('#aa-import-confirm-btn');
      disarmTwoStep('import-replace-confirm');
      if (!rawText.trim()) {
        pendingImportPreview = null;
        pendingImportMeta = null;
        resetImportConfirmBtn(confirmBtn);
        if (pvBox) pvBox.style.display = 'none';
        if (msgBox) {
          msgBox.style.color = '#fbbf24';
          msgBox.textContent = '请先选择 .json 文件，或点击「粘贴 / 查看源码」贴入配置内容。';
        }
        return false;
      }

      try {
        syncConfigFromStorage();
        const pv = previewImportConfigData(rawText, config, { mode });
        pendingImportPreview = pv;
        pendingImportMeta = { rawText, mode, confirmLabel: '' };
        if (collapseRaw) setImportRawVisible(false);

        const totalChanges =
          pv.flagChanges.length +
          pv.addedWhitelist.length +
          pv.removedWhitelist.length +
          (pv.addedExcludeBlocks?.length || 0) +
          (pv.removedExcludeBlocks?.length || 0) +
          (pv.addedExcludeVarKeys?.length || 0) +
          (pv.removedExcludeVarKeys?.length || 0) +
          pv.addedDisabled.length +
          pv.removedDisabled.length +
          pv.overrideChanges.length +
          pv.removedOverrides.length +
          pv.addedCustom.length +
          pv.updatedCustom.length +
          pv.removedCustom.length;

        const pills = [];
        if (pv.addedWhitelist.length) pills.push(`<span class="aa-pv-pill add">+ 白名单 ${pv.addedWhitelist.length} 个</span>`);
        if (pv.removedWhitelist.length) pills.push(`<span class="aa-pv-pill del">- 移除白名单 ${pv.removedWhitelist.length} 个</span>`);
        if (pv.addedExcludeBlocks?.length) pills.push(`<span class="aa-pv-pill add">+ 排除块 ${pv.addedExcludeBlocks.length} 项</span>`);
        if (pv.removedExcludeBlocks?.length) pills.push(`<span class="aa-pv-pill del">- 移除排除块 ${pv.removedExcludeBlocks.length} 项</span>`);
        if (pv.addedExcludeVarKeys?.length) pills.push(`<span class="aa-pv-pill add">+ 排除变量 ${pv.addedExcludeVarKeys.length} 项</span>`);
        if (pv.removedExcludeVarKeys?.length) pills.push(`<span class="aa-pv-pill del">- 移除排除变量 ${pv.removedExcludeVarKeys.length} 项</span>`);
        if (pv.overrideChanges.length) pills.push(`<span class="aa-pv-pill ${pv.conflicts.length ? 'warn' : 'add'}">调整内置规则 ${pv.overrideChanges.length} 条</span>`);
        if (pv.removedOverrides.length) pills.push(`<span class="aa-pv-pill del">清空内置改写 ${pv.removedOverrides.length} 条</span>`);
        if (pv.addedDisabled.length) pills.push(`<span class="aa-pv-pill warn">停用内置规则 ${pv.addedDisabled.length} 条</span>`);
        if (pv.removedDisabled.length) pills.push(`<span class="aa-pv-pill add">恢复内置规则 ${pv.removedDisabled.length} 条</span>`);
        if (pv.addedCustom.length) pills.push(`<span class="aa-pv-pill add">+ 自定义规则 ${pv.addedCustom.length} 条</span>`);
        if (pv.updatedCustom.length) pills.push(`<span class="aa-pv-pill warn">更新自定义 ${pv.updatedCustom.length} 条</span>`);
        if (pv.removedCustom.length) pills.push(`<span class="aa-pv-pill del">- 移除自定义 ${pv.removedCustom.length} 条</span>`);
        if (pv.flagChanges.length) pills.push(`<span class="aa-pv-pill">常规开关变动 ${pv.flagChanges.length} 项</span>`);

        const headerHtml = `
          <div class="aa-pv-header">
            <div style="font-size:13px;">
              <b>${pv.sourceKind === 'studio-patch' ? '工作台分享补丁' : '配置文件'}</b>
              <span class="aa-muted"> · ${mode === 'replace' ? '覆盖模式（以导入为准）' : '合并模式（保留你现有配置）'}</span>
            </div>
            <div class="aa-pv-pills">
              ${pills.length > 0 ? pills.join('') : '<span class="aa-pv-pill add">✓ 与当前配置完全一致</span>'}
            </div>
          </div>
        `;

        const sections = [];

        if (pv.addedWhitelist.length > 0 || pv.removedWhitelist.length > 0) {
          const chips = [
            ...pv.addedWhitelist.map(
              w => `<span class="aa-pv-pill add" style="font-size:12px;">+ ${escHtml(w)}</span>`
            ),
            ...pv.removedWhitelist.map(
              w => `<span class="aa-pv-pill del" style="font-size:12px;text-decoration:line-through;">- ${escHtml(w)}</span>`
            )
          ];
          sections.push(`
            <div class="aa-pv-sec">
              <div class="aa-pv-sec-title">白名单保护词</div>
              <div class="aa-pv-card add" style="margin-bottom:0;">
                <div class="aa-pv-note" style="margin-top:0;margin-bottom:6px;">绿色为新增保护词（命中时原样保留不被替换），红色删除线为覆盖模式将移除的词：</div>
                <div class="aa-chip-box">${chips.join('')}</div>
              </div>
            </div>
          `);
        }

        if ((pv.addedExcludeBlocks && pv.addedExcludeBlocks.length > 0) || (pv.removedExcludeBlocks && pv.removedExcludeBlocks.length > 0)) {
          const chips = [
            ...(pv.addedExcludeBlocks || []).map(
              item => `<span class="aa-pv-pill add" style="font-size:12px;">+ ${escHtml(item.startsWith('/') ? item : `<${item}>`)}</span>`
            ),
            ...(pv.removedExcludeBlocks || []).map(
              item => `<span class="aa-pv-pill del" style="font-size:12px;text-decoration:line-through;">- ${escHtml(item.startsWith('/') ? item : `<${item}>`)}</span>`
            )
          ];
          sections.push(`
            <div class="aa-pv-sec">
              <div class="aa-pv-sec-title">自定义排除标签 / 正则块</div>
              <div class="aa-pv-card add" style="margin-bottom:0;">
                <div class="aa-pv-note" style="margin-top:0;margin-bottom:6px;">命中这些标签或正则的整块内容将原样跳过（请核对新增的正则表达式）：</div>
                <div class="aa-chip-box">${chips.join('')}</div>
              </div>
            </div>
          `);
        }

        if ((pv.addedExcludeVarKeys && pv.addedExcludeVarKeys.length > 0) || (pv.removedExcludeVarKeys && pv.removedExcludeVarKeys.length > 0)) {
          const chips = [
            ...(pv.addedExcludeVarKeys || []).map(
              item => `<span class="aa-pv-pill add" style="font-size:12px;">+ ${escHtml(item)}</span>`
            ),
            ...(pv.removedExcludeVarKeys || []).map(
              item => `<span class="aa-pv-pill del" style="font-size:12px;text-decoration:line-through;">- ${escHtml(item)}</span>`
            )
          ];
          sections.push(`
            <div class="aa-pv-sec">
              <div class="aa-pv-sec-title">排除变量键名 / 前缀</div>
              <div class="aa-pv-card add" style="margin-bottom:0;">
                <div class="aa-pv-note" style="margin-top:0;margin-bottom:6px;">净化变量时将跳过以下键名或前缀：</div>
                <div class="aa-chip-box">${chips.join('')}</div>
              </div>
            </div>
          `);
        }

        if (pv.overrideChanges.length > 0 || pv.removedOverrides.length > 0) {
          const cards = [];
          for (const o of pv.overrideChanges) {
            const prevObj = o.kind === 'overwrite' ? o.local : o.base;
            const humanLines = describeRuleDiffHuman(prevObj, o.incoming);
            const isConflict = o.kind === 'overwrite';
            const badge = isConflict
              ? '<span class="aa-badge warn">将覆盖你本地的修改（旧版会自动存入历史栈）</span>'
              : '<span class="aa-badge ok">改写内置规则</span>';
            const techLines = [];
            if (prevObj) {
              techLines.push(
                `<div>原规则：<del class="aa-diff-del">${escHtml(prevObj.findRegex)} → ${escHtml(prevObj.replaceString === '' ? '（删除）' : prevObj.replaceString)}</del></div>`
              );
            }
            techLines.push(
              `<div style="margin-top:3px;">新规则：<ins class="aa-diff-ins">${escHtml(o.incoming.findRegex)} → ${escHtml(o.incoming.replaceString === '' ? '（删除）' : o.incoming.replaceString)}</ins></div>`
            );
            cards.push(`
              <div class="aa-pv-card ${isConflict ? 'warn' : 'add'}">
                <div class="aa-row" style="justify-content:space-between;">
                  <b style="font-size:13px;">${escHtml(o.name)}</b>
                  ${badge}
                </div>
                ${humanLines.map(t => `<div class="aa-pv-line">· ${escHtml(t)}</div>`).join('')}
                <details class="aa-tech-details">
                  <summary>查看正则细节</summary>
                  <div class="aa-tech-body">${techLines.join('')}</div>
                </details>
              </div>
            `);
          }
          for (const o of pv.removedOverrides) {
            cards.push(`
              <div class="aa-pv-card del">
                <div class="aa-row" style="justify-content:space-between;">
                  <b style="font-size:13px;">${escHtml(o.name)}</b>
                  <span class="aa-badge off">覆盖模式将恢复为官方默认</span>
                </div>
                <div class="aa-pv-line">· 你之前对这条内置规则的本地修改将被清空，恢复出厂默认行为</div>
                <details class="aa-tech-details">
                  <summary>查看被清空的本地正则</summary>
                  <div class="aa-tech-body"><del class="aa-diff-del">${escHtml(o.local.findRegex)} → ${escHtml(o.local.replaceString === '' ? '（删除）' : o.local.replaceString)}</del></div>
                </details>
              </div>
            `);
          }
          sections.push(`
            <div class="aa-pv-sec">
              <div class="aa-pv-sec-title">内置规则调整（${cards.length} 条）</div>
              ${cards.join('')}
            </div>
          `);
        }

        if (pv.addedCustom.length > 0 || pv.updatedCustom.length > 0 || pv.removedCustom.length > 0) {
          const cards = [];
          for (const r of pv.addedCustom) {
            const desc = describeRuleHuman(r);
            cards.push(`
              <div class="aa-pv-card add">
                <div class="aa-row" style="justify-content:space-between;">
                  <b style="font-size:13px;">${escHtml(r.name)}</b>
                  <div class="aa-row" style="gap:5px;">
                    <span class="aa-badge ok">新增自定义规则</span>
                    ${r.enabled ? '' : '<span class="aa-badge off">默认禁用</span>'}
                  </div>
                </div>
                <div class="aa-pv-line">· ${escHtml(desc.headline)}</div>
                ${desc.notes.map(n => `<div class="aa-pv-note">· ${escHtml(n)}</div>`).join('')}
                <details class="aa-tech-details">
                  <summary>查看规则表达式</summary>
                  <div class="aa-tech-body"><code>${escHtml(r.find)}</code> → <b>${escHtml(r.replace === '' ? '（删除）' : r.replace)}</b></div>
                </details>
              </div>
            `);
          }
          for (const u of pv.updatedCustom) {
            const desc = describeRuleHuman(u.incoming);
            cards.push(`
              <div class="aa-pv-card warn">
                <div class="aa-row" style="justify-content:space-between;">
                  <b style="font-size:13px;">${escHtml(u.incoming.name)}</b>
                  <span class="aa-badge warn">更新已有自定义规则</span>
                </div>
                <div class="aa-pv-line">· 名称/状态：<del class="aa-diff-del">${escHtml(u.local.name)}（${u.local.enabled ? '启用' : '停用'}）</del> → <ins class="aa-diff-ins">${escHtml(u.incoming.name)}（${u.incoming.enabled ? '启用' : '停用'}）</ins></div>
                <div class="aa-pv-note">· 效果：${escHtml(desc.headline)}</div>
              </div>
            `);
          }
          for (const r of pv.removedCustom) {
            const desc = describeRuleHuman(r);
            cards.push(`
              <div class="aa-pv-card del">
                <div class="aa-row" style="justify-content:space-between;">
                  <b style="font-size:13px;">${escHtml(r.name)}</b>
                  <span class="aa-badge off">覆盖模式将被移除</span>
                </div>
                <div class="aa-pv-line">· ${escHtml(desc.headline)}</div>
              </div>
            `);
          }
          sections.push(`
            <div class="aa-pv-sec">
              <div class="aa-pv-sec-title">自定义规则变更（${cards.length} 条）</div>
              ${cards.join('')}
            </div>
          `);
        }

        if (pv.addedDisabled.length > 0 || pv.removedDisabled.length > 0) {
          const rows = [
            ...pv.addedDisabled.map(
              d => `<div class="aa-pv-line">· <span class="aa-badge warn">停用</span> <b>${escHtml(d)}</b>（导入后这条内置规则不再自动替换）</div>`
            ),
            ...pv.removedDisabled.map(
              d => `<div class="aa-pv-line">· <span class="aa-badge ok">重新启用</span> <b>${escHtml(d)}</b></div>`
            )
          ];
          sections.push(`
            <div class="aa-pv-sec">
              <div class="aa-pv-sec-title">内置规则开关（${rows.length} 条）</div>
              <div class="aa-pv-card warn">${rows.join('')}</div>
            </div>
          `);
        }

        if (pv.flagChanges.length > 0) {
          const rows = pv.flagChanges.map(
            f =>
              `<div class="aa-pv-line">· ${escHtml(f.label)}：<del class="aa-diff-del">${f.from ? '开启' : '关闭'}</del> → <ins class="aa-diff-ins">${f.to ? '开启' : '关闭'}</ins></div>`
          );
          sections.push(`
            <div class="aa-pv-sec">
              <div class="aa-pv-sec-title">常规功能开关（${pv.flagChanges.length} 项）</div>
              <div class="aa-pv-card">${rows.join('')}</div>
            </div>
          `);
        }

        if (sections.length === 0) {
          sections.push(
            '<div class="aa-empty" style="margin-top:6px;">这份配置与你当前的本地设置完全一致，没有任何新增、修改或移除项。</div>'
          );
        }

        pvBox.style.maxHeight = 'min(46vh, 420px)';
        pvBox.style.overflowY = 'auto';
        pvBox.innerHTML = headerHtml + sections.join('');
        pvBox.style.display = 'block';

        const isReplaceWithChanges = mode === 'replace' && totalChanges > 0;
        const confirmLabel =
          totalChanges > 0
            ? isReplaceWithChanges
              ? `覆盖现有配置（共 ${totalChanges} 项变更）`
              : `确认并应用以上 ${totalChanges} 项变更`
            : '配置已完全一致，无需重复导入';
        pendingImportMeta.confirmLabel = confirmLabel;

        if (confirmBtn) {
          confirmBtn.style.display = '';
          confirmBtn.disabled = totalChanges === 0;
          confirmBtn.classList.remove('arming');
          confirmBtn.classList.toggle('danger', isReplaceWithChanges);
          confirmBtn.classList.toggle('primary', !isReplaceWithChanges);
          confirmBtn.textContent = confirmLabel;
        }
        if (msgBox) {
          msgBox.style.color = totalChanges > 0 ? (isReplaceWithChanges ? '#fde68a' : '#6ee7b7') : '#94a3b8';
          msgBox.textContent =
            totalChanges > 0
              ? isReplaceWithChanges
                ? '覆盖模式将完全替换本地配置（不可逆），请核对清单后点击左侧红色按钮并再次点击确认。'
                : '请核对上方清单，确认没问题后点击左侧蓝色按钮生效。'
              : '没有检测到任何需要更新的内容。';
        }
        if (scrollIntoView && typeof pvBox.scrollIntoView === 'function') {
          pvBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
        return true;
      } catch (e) {
        pendingImportPreview = null;
        pendingImportMeta = null;
        resetImportConfirmBtn(confirmBtn);
        if (pvBox) pvBox.style.display = 'none';
        if (msgBox) {
          msgBox.style.color = '#ff8b84';
          msgBox.textContent = e.message;
        }
        return false;
      }
    }

    overlay.querySelector('#aa-import-text').addEventListener('input', () => {
      clearPendingImportPreview();
    });
    overlay.querySelector('#aa-import-mode').addEventListener('change', () => {
      const hasRaw = String(overlay.querySelector('#aa-import-text')?.value || '').trim().length > 0;
      if (hasRaw && pendingImportPreview) {
        runImportPreview({ collapseRaw: false, scrollIntoView: false });
      } else {
        pendingImportPreview = null;
        pendingImportMeta = null;
        resetImportConfirmBtn(overlay.querySelector('#aa-import-confirm-btn'));
      }
    });
    overlay.querySelector('#aa-import-file').addEventListener('change', ev => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        loadedImportFileName = file.name;
        overlay.querySelector('#aa-import-text').value = String(reader.result || '');
        const ftag = overlay.querySelector('#aa-import-file-tag');
        if (ftag) {
          ftag.textContent = `已载入：${file.name}`;
          ftag.style.display = 'inline-flex';
        }
        runImportPreview({ collapseRaw: true, scrollIntoView: true });
      };
      reader.readAsText(file, 'utf-8');
      ev.target.value = '';
    });

    overlay.addEventListener('click', async ev => {
      if (ev.target === overlay) {
        closePanel();
        return;
      }

      const tabBtn = ev.target && ev.target.closest ? ev.target.closest('[data-aa-tab]') : null;
      if (tabBtn) {
        const nextTab = tabBtn.getAttribute('data-aa-tab');
        const changed = nextTab !== activeTab;
        activeTab = nextTab;
        renderHeaderAndTabs();
        if (activeTab === 'general' && changed) renderHistory();
        if (activeTab === 'builtin') renderBuiltinList();
        if (activeTab === 'custom') renderCustomList();
        if (activeTab === 'mistake' && changed) refreshLoadedMistakePreview();
        return;
      }

      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-aa-action]') : null;
      if (!btn) return;
      const action = btn.getAttribute('data-aa-action');

      if (action === 'close') {
        closePanel();
        return;
      }

      if (action === 'add-wl-chip') {
        addWhitelistWordsFromInput();
        return;
      }

      if (action === 'remove-wl-chip') {
        const word = String(btn.getAttribute('data-aa-word') || '');
        armTwoStep(
          `remove-wl:${word}`,
          btn,
          '×',
          '确认删除',
          () => {
            const res = mutateConfig(latest => ({
              ...latest,
              whitelist: latest.whitelist.filter(w => w !== word)
            }));
            renderWhitelistChips();
            renderHeaderAndTabs();
            if (res.saved) flashSaved();
          },
          { armParentSelector: '.aa-chip', defaultTitle: '移除', armedTitle: '再次点击确认移除' }
        );
        return;
      }

      if (action === 'add-exblock-chip') {
        addExcludeBlocksFromInput();
        return;
      }

      if (action === 'remove-exblock-chip') {
        const val = String(btn.getAttribute('data-aa-val') || '');
        armTwoStep(
          `remove-exblock:${val}`,
          btn,
          '×',
          '确认删除',
          () => {
            const res = mutateConfig(latest => ({
              ...latest,
              excludeBlocks: latest.excludeBlocks.filter(x => x !== val)
            }));
            renderExcludeChips();
            if (res.saved) flashSaved();
          },
          { armParentSelector: '.aa-chip', defaultTitle: '移除', armedTitle: '再次点击确认移除' }
        );
        return;
      }

      if (action === 'add-exvar-chip') {
        addExcludeVarKeysFromInput();
        return;
      }

      if (action === 'remove-exvar-chip') {
        const val = String(btn.getAttribute('data-aa-val') || '');
        armTwoStep(
          `remove-exvar:${val}`,
          btn,
          '×',
          '确认删除',
          () => {
            const res = mutateConfig(latest => ({
              ...latest,
              excludeVarKeys: latest.excludeVarKeys.filter(x => x !== val)
            }));
            renderExcludeChips();
            if (res.saved) flashSaved();
          },
          { armParentSelector: '.aa-chip', defaultTitle: '移除', armedTitle: '再次点击确认移除' }
        );
        return;
      }

      if (action === 'run-latest') {
        syncConfigFromStorage();
        const r = await processLatestAssistant();
        renderHistory();
        if (r && r.restoredToRaw) {
          showActionFeedback(
            'ok',
            r.varChanged
              ? `已重配第 ${r.messageId} 楼：正文已恢复原文，变量净化 ${r.hitCount} 处。`
              : `已重配第 ${r.messageId} 楼：已按当前配置恢复原文。`
          );
        } else if (r && r.changed) {
          showActionFeedback('ok', `已重配第 ${r.messageId} 楼（共处理 ${r.hitCount} 处替换）。`);
        } else if (r && r.reason === 'no-assistant') {
          showActionFeedback('warn', '最近楼层中未找到 AI 回复。');
        } else {
          showActionFeedback('info', '最新 AI 回复按当前配置无需改动。');
        }
        return;
      }

      if (action === 'sanitize-vars') {
        syncConfigFromStorage();
        btn.disabled = true;
        try {
          const vRes = await sanitizeVariablesNow({ force: true, silent: false, recordUndo: true });
          renderHistory();
          if (vRes.changed) {
            showActionFeedback('ok', `已净化变量 ${vRes.hitCount} 处（${formatPairsPreview(vRes.details)}），并刷新状态栏显示。`);
          } else if (vRes.reason === 'no-variable-api') {
            showActionFeedback('warn', '当前环境未检测到酒馆变量接口，无法读取变量。');
          } else {
            showActionFeedback(
              'info',
              vRes.messageId >= 0
                ? (config.sanitizeChatVariables
                    ? `已扫描第 ${vRes.messageId} 楼与聊天变量，未命中古风词。`
                    : `已扫描第 ${vRes.messageId} 楼变量，未命中古风词（默认不扫聊天级变量）。`)
                : (config.sanitizeChatVariables
                    ? '已扫描当前聊天变量，未命中古风词。'
                    : '未找到可扫描的楼层变量（如需扫描聊天级变量请先开启「含聊天级变量」）。')
            );
          }
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
        return;
      }

      if (action === 'revert') {
        const rev = await revertLast();
        renderHistory();
        if (rev && rev.reverted) {
          showActionFeedback('ok', rev.varsReverted ? '已撤回上次替换与变量修改。' : '已撤回上次替换。');
        } else {
          showActionFeedback('warn', '当前会话暂无可撤回的替换记录。');
        }
        return;
      }

      if (action === 'test') {
        const sample = String(overlay.querySelector('#aa-test-input')?.value || '');
        const outBox = overlay.querySelector('#aa-test-output');
        if (!outBox) return;
        if (!sample.trim()) {
          outBox.style.display = 'none';
          outBox.innerHTML = '';
          return;
        }
        const draft = normalizeConfig(readGeneralDraft());
        const res = applyAntiArchaic(sample, { ...draft, enabled: true });
        outBox.style.display = 'block';
        if (!res.changed) {
          const hasActiveCustom = draft.customEnabled && draft.customRules.some(r => r.enabled);
          const emptyHint = !draft.builtinEnabled && !hasActiveCustom
            ? '未命中任何规则（当前内置规则与自定义规则均未启用生效，原样保留）'
            : '未命中任何规则（原样保留）';
          outBox.innerHTML = `<div class="aa-subbox aa-muted" style="margin-top:0;">${emptyHint}</div>`;
        } else {
          outBox.innerHTML = `
            <div class="aa-subbox" style="margin-top:0;">
              <div style="margin-bottom:6px;line-height:1.7;word-break:break-word;"><b>红绿对比：</b>${renderInlineDiffHtml(sample, res.text, false)}</div>
              ${renderDetailsHtml(res.details)}
            </div>
          `;
        }
        return;
      }

      if (action === 'toggle-log') {
        const mid = Number(btn.getAttribute('data-aa-mid'));
        expandedLogMessageId = expandedLogMessageId === mid ? null : mid;
        renderHistory();
        return;
      }

      if (action === 'quick-whitelist') {
        const word = String(btn.getAttribute('data-aa-word') || '').trim();
        if (!word) return;
        const res = mutateConfig(latest => ({
          ...latest,
          whitelist: latest.whitelist.includes(word) ? latest.whitelist : [...latest.whitelist, word]
        }));
        syncGeneralInputs();
        renderHeaderAndTabs();
        if (res.saved) {
          notify('success', `已将「${word}」加入白名单（可点“立即重配最新 AI 楼层”立刻生效）`);
        }
        return;
      }

      if (action === 'jump-builtin') {
        const name = String(btn.getAttribute('data-aa-name') || '');
        activeTab = 'builtin';
        builtinSearch = name;
        builtinFilter = 'all';
        editingBuiltinName = name;
        overlay.querySelector('#aa-builtin-search').value = name;
        overlay.querySelector('#aa-builtin-filter').value = 'all';
        renderHeaderAndTabs();
        renderBuiltinList();
        return;
      }

      if (action === 'jump-custom') {
        const name = String(btn.getAttribute('data-aa-name') || '');
        activeTab = 'custom';
        customSearch = name;
        customFilter = 'all';
        const searchEl = overlay.querySelector('#aa-custom-search');
        const filterEl = overlay.querySelector('#aa-custom-filter');
        if (searchEl) searchEl.value = name;
        if (filterEl) filterEl.value = 'all';
        renderHeaderAndTabs();
        renderCustomList();
        return;
      }

      if (action === 'load-latest-mistake') {
        const latest = await findLatestAssistantMessage();
        if (!latest || !latest.message) {
          notify('warning', '未找到可载入的最新 AI 楼层');
          return;
        }
        const origin = rawOriginMap.get(latest.messageId);
        if (origin && origin.rawText && origin.rawText !== latest.message) {
          loadedDiffBase = {
            messageId: latest.messageId,
            rawText: origin.rawText,
            replacedText: latest.message
          };
        } else {
          loadedDiffBase = null;
        }
        mistakePreviewMode = 'auto';
        overlay.querySelector('#aa-mk-mistaken').value = latest.message;
        overlay.querySelector('#aa-mk-expected').value = latest.message;
        renderSuspectPreview();
        return;
      }

      if (action === 'scan-mistake') {
        renderSuspectPreview();
        return;
      }

      if (action === 'toggle-mistake-view') {
        const curIsDiff = overlay.querySelector('#aa-mk-view-toggle')?.textContent?.includes('盲猜');
        mistakePreviewMode = curIsDiff ? 'suspect' : 'diff';
        renderSuspectPreview();
        return;
      }

      if (action === 'pick-diff') {
        const dIdx = Number(btn.getAttribute('data-aa-didx'));
        const seg = lastDiffSegments[dIdx];
        const candBox = overlay.querySelector('#aa-mk-candidates');
        if (!seg || seg.type === 'same' || !candBox) return;
        const oldLabel = seg.oldText || '（空）';
        const newLabel = seg.newText || '（删除）';
        candBox.style.display = 'block';
        candBox.innerHTML = `
          <div style="margin-bottom:6px;">
            选中真实替换点：<del class="aa-diff-del">${escHtml(oldLabel)}</del> → <ins class="aa-diff-ins">${escHtml(newLabel)}</ins>
          </div>
          <div class="aa-row">
            ${seg.oldText ? `<button type="button" class="aa-btn primary sm" data-aa-action="restore-diff-to-expected" data-aa-didx="${dIdx}">还原「${escHtml(seg.oldText)}」到右框（准备修补规则）</button>` : ''}
            ${seg.oldText ? `<button type="button" class="aa-btn sm" data-aa-action="quick-whitelist" data-aa-word="${escHtml(seg.oldText)}">+ 直接加白名单「${escHtml(seg.oldText)}」</button>` : ''}
          </div>
        `;
        return;
      }

      if (action === 'restore-diff-to-expected') {
        const dIdx = Number(btn.getAttribute('data-aa-didx'));
        const seg = lastDiffSegments[dIdx];
        if (!seg || !loadedDiffBase) return;
        const expEl = overlay.querySelector('#aa-mk-expected');
        const base = loadedDiffBase.replacedText;
        const restored = base.slice(0, seg.newStart) + seg.oldText + base.slice(seg.newEnd);
        expEl.value = restored;
        mistakePreviewMode = 'diff';
        renderSuspectPreview();
        notify('info', `已在右框还原「${seg.oldText}」，点击「分析差异并生成防误杀补丁」即可修补对应规则`);
        return;
      }

      if (action === 'pick-suspect') {
        const idx = Number(btn.getAttribute('data-aa-idx'));
        const item = lastSuspects[idx];
        const candBox = overlay.querySelector('#aa-mk-candidates');
        if (!item || !candBox) return;
        candBox.style.display = 'block';
        candBox.innerHTML = `
          <div style="margin-bottom:6px;">疑似替换点：<code>${escHtml(item.ctxBefore)}</code><b>[${escHtml(item.replaceString)}]</b><code>${escHtml(item.ctxAfter)}</code>（点选原句自动回填右框）：</div>
          <div class="aa-row">
            ${item.candidates
              .map(
                (c, cIdx) =>
                  `<button type="button" class="aa-btn sm" data-aa-action="apply-candidate" data-aa-sidx="${idx}" data-aa-cidx="${cIdx}">${escHtml(c.preview)} <span class="aa-muted">(${escHtml(c.ruleName)})</span></button>`
              )
              .join('')}
          </div>
        `;
        return;
      }

      if (action === 'apply-candidate') {
        const sIdx = Number(btn.getAttribute('data-aa-sidx'));
        const cIdx = Number(btn.getAttribute('data-aa-cidx'));
        const item = lastSuspects[sIdx];
        const cand = item && item.candidates[cIdx];
        if (!item || !cand) return;
        const expEl = overlay.querySelector('#aa-mk-expected');
        const curText = expEl.value || overlay.querySelector('#aa-mk-mistaken').value;
        const targetSlice = item.ctxBefore + item.replaceString + item.ctxAfter;
        const nextSlice = item.ctxBefore + cand.word + item.ctxAfter;
        if (curText.includes(targetSlice)) {
          expEl.value = curText.replace(targetSlice, nextSlice);
        } else {
          expEl.value = curText.slice(0, item.start) + cand.word + curText.slice(item.end);
        }
        notify('info', `已将期望正文中的「${item.replaceString}」回填为「${cand.word}」，请点“分析差异并生成防误杀补丁”`);
        return;
      }

      if (action === 'analyze-mistake') {
        const mistaken = String(overlay.querySelector('#aa-mk-mistaken')?.value || '');
        const expected = String(overlay.querySelector('#aa-mk-expected')?.value || '');
        const outBox = overlay.querySelector('#aa-mk-analysis');
        lastAnalysis = analyzeMistakeDiff(mistaken, expected, config);
        if (!lastAnalysis.hunks.length) {
          outBox.innerHTML = '<div class="aa-muted">左右正文完全一致或为空，请先在右框把误杀改回正确原文。</div>';
          return;
        }
        const hunk = lastAnalysis.hunks[0];
        const blocks = [];

        if (hunk.hitRules.length > 0) {
          blocks.push(
            hunk.hitRules
              .map(
                (hr, rIdx) => `
              <div class="aa-subbox">
                <div style="margin-bottom:6px;">
                  命中规则：<b>${escHtml(hr.ruleName)}</b>
                  <span class="aa-from">${escHtml(hr.matchedText)}</span> → <span class="aa-to">${escHtml(hr.replaceString || '空')}</span>
                </div>
                <div class="aa-row" style="margin-bottom:6px;">
                  <button type="button" class="aa-btn sm" data-aa-action="quick-whitelist" data-aa-word="${escHtml(hr.whitelistCandidate)}">直接加白名单「${escHtml(hr.whitelistCandidate)}」</button>
                  <button type="button" class="aa-btn sm" data-aa-action="jump-builtin" data-aa-name="${escHtml(hr.ruleName)}">跳去手动编辑规则</button>
                </div>
                ${hr.suggestions
                  .map(
                    (s, sIdx) => `
                  <div class="aa-row" style="justify-content:space-between;padding:4px 0;border-top:1px solid #1e2833;">
                    <div style="flex:1;min-width:220px;">
                      <div>${escHtml(s.label)}</div>
                      <code>${escHtml(s.nextFindRegex)}</code>
                    </div>
                    <button type="button" class="aa-btn primary sm" data-aa-action="apply-mistake-patch" data-aa-ridx="${rIdx}" data-aa-sidx="${sIdx}">应用此补丁</button>
                  </div>`
                  )
                  .join('')}
              </div>`
              )
              .join('')
          );
        }

        if (hunk.adjacentSourceRules && hunk.adjacentSourceRules.length > 0) {
          blocks.push(`
            <div class="aa-subbox" style="border-color:#6c511d;">
              <div style="margin-bottom:6px;color:#f2cc60;"><b>检测到源头规则拼接叠字 / 畸变：</b></div>
              ${hunk.adjacentSourceRules
                .map(
                  (sr, srIdx) => `
                <div class="aa-row" style="justify-content:space-between;padding:4px 0;border-top:1px solid #1e2833;">
                  <div style="flex:1;min-width:220px;">
                    <div>${escHtml(sr.label)}</div>
                    <code>${escHtml(sr.nextFindRegex)}</code> → <b>${escHtml(sr.replaceString)}</b>
                  </div>
                  <button type="button" class="aa-btn primary sm" data-aa-action="apply-source-patch" data-aa-sridx="${srIdx}">一键升级源头规则</button>
                </div>`
                )
                .join('')}
            </div>
          `);
        }

        if (!hunk.hitRules.length) {
          const sugList = hunk.newRuleSuggestions || [];
          const firstSug = sugList[0] || null;
          blocks.push(`
            <div class="aa-subbox">
              <div style="margin-bottom:6px;">
                差异：<span class="aa-from">${escHtml(hunk.oldPart || '(空)')}</span> → <span class="aa-to">${escHtml(hunk.newPart || '（删除）')}</span>
                <span class="aa-muted" style="margin-left:6px;">${
                  config.builtinEnabled
                    ? '未直接命中现有内置规则，已自动补全防误杀上下文生成新规则方案：'
                    : '当前已关闭内置规则，已自动补全防误杀上下文生成新自定义规则方案：'
                }</span>
              </div>
              ${
                sugList.length > 0
                  ? sugList
                      .map(
                        (s, idx) => `
                    <div class="aa-row" style="justify-content:space-between;padding:5px 0;border-top:1px solid #1e2833;">
                      <div style="flex:1;min-width:220px;">
                        <div>${escHtml(s.label)} <span class="aa-badge">${s.isRegex ? '正则' : '整词'}</span></div>
                        <code>${escHtml(s.find)}</code> → <b>${escHtml(s.replace === '' ? '（删除）' : s.replace)}</b>
                      </div>
                      <button type="button" class="aa-btn primary sm" data-aa-action="add-suggested-custom" data-aa-nidx="${idx}">添加为自定义规则</button>
                    </div>`
                      )
                      .join('')
                  : '<div class="aa-muted">缺少足够上下文字符以安全自动生成规则，请在下方手动微调（建议至少绑定 2 个上下文字符防止误杀）。</div>'
              }
              <div style="margin-top:8px;padding-top:8px;border-top:1px solid #1e2833;">
                <div class="aa-muted" style="margin-bottom:4px;">或微调后手动添加为自定义规则：</div>
                <div class="aa-grid-2" style="margin-bottom:6px;">
                  <input id="aa-mk-custom-find" class="aa-input" type="text" value="${escHtml(firstSug ? firstSug.find : '')}" placeholder="匹配词或 /正则/g" />
                  <input id="aa-mk-custom-rep" class="aa-input" type="text" value="${escHtml(firstSug ? firstSug.replace : hunk.newPart)}" placeholder="替换词（留空为删除）" />
                </div>
                <div class="aa-row">
                  <label style="display:flex;gap:5px;align-items:center;font-size:12px;cursor:pointer;">
                    <input type="checkbox" id="aa-mk-custom-regex" ${firstSug && firstSug.isRegex ? 'checked' : ''} /> 正则模式
                  </label>
                  <button type="button" class="aa-btn sm primary" data-aa-action="add-manual-mistake-custom">确认添加到自定义规则</button>
                  <span id="aa-mk-custom-err" class="aa-muted" style="color:#ff8b84;"></span>
                </div>
              </div>
            </div>
          `);
        }

        outBox.innerHTML = blocks.join('');
        return;
      }

      if (action === 'apply-mistake-patch') {
        const rIdx = Number(btn.getAttribute('data-aa-ridx'));
        const sIdx = Number(btn.getAttribute('data-aa-sidx'));
        const hr = lastAnalysis?.hunks?.[0]?.hitRules?.[rIdx];
        const sug = hr?.suggestions?.[sIdx];
        if (!hr || !sug) return;
        try {
          const res = mutateConfig(latest =>
            applyBuiltinOverrideWithHistory(latest, hr.ruleName, sug.nextFindRegex, hr.replaceString, `误杀反推:${sug.label}`)
          );
          renderAll();
          if (res.saved) {
            notify('success', `已为「${hr.ruleName}」应用防误杀补丁并留存历史（可点重配最新楼层立即生效）`);
          }
        } catch (e) {
          notify('warning', e.message);
        }
        return;
      }

      if (action === 'apply-source-patch') {
        const srIdx = Number(btn.getAttribute('data-aa-sridx'));
        const sr = lastAnalysis?.hunks?.[0]?.adjacentSourceRules?.[srIdx];
        if (!sr) return;
        try {
          const res = mutateConfig(latest =>
            applyBuiltinOverrideWithHistory(latest, sr.ruleName, sr.nextFindRegex, sr.replaceString, `防拼接叠字:${sr.combinedDisplay}`)
          );
          renderAll();
          if (res.saved) {
            notify('success', `已升级源头规则「${sr.ruleName}」并留存历史（点重配最新 AI 楼层立即生效）`);
          }
        } catch (e) {
          notify('warning', e.message);
        }
        return;
      }

      if (action === 'add-suggested-custom') {
        const nIdx = Number(btn.getAttribute('data-aa-nidx'));
        const sug = lastAnalysis?.hunks?.[0]?.newRuleSuggestions?.[nIdx];
        if (!sug) return;
        syncConfigFromStorage();
        const dup = config.customRules.some(
          r => r.find === sug.find && r.replace === sug.replace && Boolean(r.isRegex) === Boolean(sug.isRegex)
        );
        if (dup) {
          notify('info', `自定义规则「${sug.name}」已存在`);
          return;
        }
        const res = mutateConfig(latest => {
          const exists = latest.customRules.some(
            r => r.find === sug.find && r.replace === sug.replace && Boolean(r.isRegex) === Boolean(sug.isRegex)
          );
          if (exists) return latest;
          return {
            ...latest,
            customRules: [
              {
                id: makeRuleId(latest.customRules.length),
                name: sug.name,
                find: sug.find,
                replace: sug.replace,
                isRegex: Boolean(sug.isRegex),
                enabled: true
              },
              ...latest.customRules
            ]
          };
        });
        renderAll();
        if (res.saved) {
          notify('success', `已添加防误杀自定义规则「${sug.name}」（点重配最新 AI 楼层立即生效）`);
        }
        return;
      }

      if (action === 'add-manual-mistake-custom') {
        const find = String(overlay.querySelector('#aa-mk-custom-find')?.value || '').trim();
        const replace = String(overlay.querySelector('#aa-mk-custom-rep')?.value ?? '');
        const looksLikeLiteral = find.startsWith('/') && find.lastIndexOf('/') > 0;
        const isRegex = Boolean(overlay.querySelector('#aa-mk-custom-regex')?.checked) || looksLikeLiteral;
        const errBox = overlay.querySelector('#aa-mk-custom-err');
        const parsed = parseRulePattern(find, isRegex);
        if (!parsed.ok) {
          if (errBox) errBox.textContent = parsed.error;
          return;
        }
        if (errBox) errBox.textContent = '';
        const name = `${find.slice(0, 18)}→${replace === '' ? '空' : replace.slice(0, 12)}`;
        const res = mutateConfig(latest => ({
          ...latest,
          customRules: [
            {
              id: makeRuleId(latest.customRules.length),
              name,
              find,
              replace,
              isRegex,
              enabled: true
            },
            ...latest.customRules
          ]
        }));
        renderAll();
        if (res.saved) {
          notify('success', `已添加自定义规则「${name}」`);
        }
        return;
      }

      if (action === 'toggle-all-builtin') {
        const res = mutateConfig(latest => ({ ...latest, builtinEnabled: !latest.builtinEnabled }));
        syncGeneralInputs();
        renderAll();
        if (res.saved) {
          flashSaved();
          notify(
            config.builtinEnabled ? 'success' : 'info',
            config.builtinEnabled
              ? '已恢复开启内置规则（原有的单条禁用与改写记录已保留）'
              : config.customEnabled
                ? '已一键关闭全部内置规则，当前仅保留自定义规则生效'
                : '已一键关闭全部内置规则（自定义规则目前也处于关闭状态）'
          );
        }
        return;
      }

      if (action === 'toggle-all-custom') {
        const res = mutateConfig(latest => ({ ...latest, customEnabled: !latest.customEnabled }));
        syncGeneralInputs();
        renderAll();
        if (res.saved) {
          flashSaved();
          notify(
            config.customEnabled ? 'success' : 'info',
            config.customEnabled
              ? '已恢复开启自定义规则（原有的单条启用/禁用状态已保留）'
              : config.builtinEnabled
                ? '已一键关闭全部自定义规则，原有的单条启用/禁用状态已保留'
                : '已一键关闭全部自定义规则（内置规则目前也处于关闭状态）'
          );
        }
        return;
      }

      if (action === 'builtin-toggle') {
        const name = btn.getAttribute('data-aa-name');
        const res = mutateConfig(latest => {
          const set = new Set(latest.disabledRules);
          if (set.has(name)) set.delete(name);
          else set.add(name);
          return { ...latest, disabledRules: [...set] };
        });
        renderHeaderAndTabs();
        renderBuiltinList();
        if (res.saved) flashSaved();
        return;
      }

      if (action === 'builtin-edit') {
        const name = btn.getAttribute('data-aa-name');
        editingBuiltinName = editingBuiltinName === name ? null : name;
        renderBuiltinList();
        return;
      }

      if (action === 'builtin-cancel-edit') {
        editingBuiltinName = null;
        renderBuiltinList();
        return;
      }

      if (action === 'builtin-save-edit') {
        const name = btn.getAttribute('data-aa-name');
        const row = btn.closest('.aa-item');
        const nextRegex = String(row.querySelector('.aa-bi-regex')?.value || '').trim();
        const nextRep = String(row.querySelector('.aa-bi-replace')?.value ?? '');
        const errBox = row.querySelector('.aa-bi-err');
        try {
          const res = mutateConfig(latest => applyBuiltinOverrideWithHistory(latest, name, nextRegex, nextRep, '手动编辑'));
          editingBuiltinName = null;
          renderHeaderAndTabs();
          renderBuiltinList();
          if (res.saved) {
            notify('success', `已保存内置规则修改：${name}`);
          }
        } catch (e) {
          if (errBox) errBox.textContent = e.message;
        }
        return;
      }

      if (action === 'builtin-history') {
        const name = btn.getAttribute('data-aa-name');
        expandedHistoryRule = expandedHistoryRule === name ? null : name;
        renderBuiltinList();
        return;
      }

      if (action === 'builtin-revert-hist') {
        const name = btn.getAttribute('data-aa-name');
        const idx = Number(btn.getAttribute('data-aa-idx'));
        try {
          const res = mutateConfig(latest => revertBuiltinToHistory(latest, name, idx));
          renderHeaderAndTabs();
          renderBuiltinList();
          if (res.saved) {
            notify('success', `已将「${name}」回退至历史版本`);
          }
        } catch (e) {
          notify('warning', e.message);
        }
        return;
      }

      if (action === 'builtin-restore') {
        const name = btn.getAttribute('data-aa-name');
        armTwoStep(`restore:${name}`, btn, '还原默认', '再次点击确认还原', () => {
          const res = mutateConfig(latest => restoreBuiltinWithHistory(latest, name));
          editingBuiltinName = null;
          renderHeaderAndTabs();
          renderBuiltinList();
          if (res.saved) {
            notify('success', `已还原默认规则：${name}（旧修改已保存在历史栈）`);
          }
        });
        return;
      }

      if (action === 'custom-submit') {
        const find = String(overlay.querySelector('#aa-cf-find')?.value || '').trim();
        const replace = String(overlay.querySelector('#aa-cf-replace')?.value ?? '');
        const name = String(overlay.querySelector('#aa-cf-name')?.value || '').trim();
        const looksLikeLiteral = find.startsWith('/') && find.lastIndexOf('/') > 0;
        const isRegex = Boolean(overlay.querySelector('#aa-cf-regex')?.checked) || looksLikeLiteral;
        const msgBox = overlay.querySelector('#aa-cf-msg');

        const parsed = parseRulePattern(find, isRegex);
        if (!parsed.ok) {
          msgBox.style.color = '#ff8b84';
          msgBox.textContent = parsed.error;
          return;
        }

        let savedItem = null;
        const res = mutateConfig(latest => {
          const nextList = [...latest.customRules];
          const computedName = name || `${find.slice(0, 18)}→${replace === '' ? '空' : replace.slice(0, 12)}`;
          if (editingCustomId) {
            const idx = nextList.findIndex(x => x.id === editingCustomId);
            const editedItem = {
              id: editingCustomId,
              name: computedName,
              find,
              replace,
              isRegex,
              enabled: idx >= 0 ? nextList[idx].enabled : true
            };
            savedItem = editedItem;
            if (idx >= 0) nextList[idx] = editedItem;
            else nextList.unshift(editedItem);
          } else {
            savedItem = {
              id: makeRuleId(nextList.length),
              name: computedName,
              find,
              replace,
              isRegex,
              enabled: true
            };
            nextList.unshift(savedItem);
          }
          return { ...latest, customRules: nextList };
        });
        resetCustomForm();
        renderHeaderAndTabs();
        renderCustomList();
        renderHistory();
        if (
          savedItem &&
          (customSearch.trim() || customFilter !== 'all') &&
          filterCustomRules([savedItem], customSearch, customFilter).length === 0
        ) {
          msgBox.style.color = '#fde68a';
          msgBox.textContent = res.saved
            ? `已保存「${savedItem.name}」，但当前搜索/筛选条件未显示该条（点下方“清空筛选”可查看）`
            : `「${savedItem.name}」仅临时生效（写入本地存储失败），且当前搜索/筛选条件未显示该条`;
        }
        if (res.saved) {
          notify('success', '自定义规则已保存');
        }
        return;
      }

      if (action === 'custom-cancel') {
        resetCustomForm();
        return;
      }

      if (action === 'custom-clear-search') {
        resetCustomSearch();
        renderCustomList();
        overlay.querySelector('#aa-custom-search')?.focus?.();
        return;
      }

      if (action === 'custom-toggle') {
        const id = btn.getAttribute('data-aa-id');
        const res = mutateConfig(latest => ({
          ...latest,
          customRules: latest.customRules.map(r => (r.id === id ? { ...r, enabled: !r.enabled } : r))
        }));
        renderHeaderAndTabs();
        renderCustomList();
        if (res.saved) flashSaved();
        return;
      }

      if (action === 'custom-edit') {
        const id = btn.getAttribute('data-aa-id');
        syncConfigFromStorage();
        const target = config.customRules.find(r => r.id === id);
        if (!target) {
          renderHeaderAndTabs();
          renderCustomList();
          notify('warning', '该自定义规则已不存在，列表已刷新');
          return;
        }
        editingCustomId = target.id;
        overlay.querySelector('#aa-custom-form-title').textContent = `编辑自定义规则：${target.name}`;
        overlay.querySelector('#aa-cf-submit-btn').textContent = '保存修改';
        overlay.querySelector('#aa-cf-cancel-btn').style.display = '';
        overlay.querySelector('#aa-cf-find').value = target.find;
        overlay.querySelector('#aa-cf-replace').value = target.replace;
        overlay.querySelector('#aa-cf-name').value = target.name;
        overlay.querySelector('#aa-cf-regex').checked = Boolean(target.isRegex);
        overlay.querySelector('#aa-cf-msg').textContent = '';
        overlay.querySelector('#aa-custom-form-title')?.closest('.aa-item')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
        return;
      }

      if (action === 'custom-delete') {
        const id = btn.getAttribute('data-aa-id');
        armTwoStep(`del-custom:${id}`, btn, '删除', '确认删除', () => {
          if (editingCustomId === id) resetCustomForm();
          const res = mutateConfig(latest => ({
            ...latest,
            customRules: latest.customRules.filter(r => r.id !== id)
          }));
          renderHeaderAndTabs();
          renderCustomList();
          renderHistory();
          if (res.saved) {
            notify('info', '已删除自定义规则');
          }
        });
        return;
      }

      if (action === 'check-update') {
        await runUpdateCheck(true);
        return;
      }

      if (action === 'toggle-rule-diff') {
        expandedRuleDiff = !expandedRuleDiff;
        renderUpdateStatus(lastUpdateInfo);
        return;
      }

      if (action === 'copy-update-import') {
        if (!lastUpdateInfo || !lastUpdateInfo.importSnippet) return;
        const snippet = lastUpdateInfo.importSnippet;
        try {
          const clip = doc.defaultView?.navigator?.clipboard || (typeof navigator !== 'undefined' ? navigator.clipboard : null);
          if (clip && typeof clip.writeText === 'function') {
            await clip.writeText(snippet);
            notify('success', `已复制最新 import 代码`);
          } else {
            clearPendingImportPreview({ hidePreview: true });
            setImportRawVisible(true);
            overlay.querySelector('#aa-import-text').value = snippet;
            notify('info', '已将新版 import 代码填入下方文本框，可手动复制');
          }
        } catch {
          clearPendingImportPreview({ hidePreview: true });
          setImportRawVisible(true);
          overlay.querySelector('#aa-import-text').value = snippet;
          notify('info', '剪贴板不可用，已将新版 import 代码填入下方文本框');
        }
        return;
      }

      if (action === 'hot-reload-update') {
        if (btn.disabled || !lastUpdateInfo || !lastUpdateInfo.moduleUrl) return;
        const targetRef = lastUpdateInfo.targetRef || 'main';
        if (parseSemver(targetRef) && compareSemver(targetRef, SCRIPT_VERSION) <= 0) {
          notify('warning', `目标版本 ${targetRef} 不高于当前版本 ${SCRIPT_VERSION}，已阻止降级热加载`);
          return;
        }
        btn.disabled = true;
        try {
          // 先拉取源码做安全验身，国内四节点 jsDelivr 轮询 + 节点记忆，杜绝 CDN 返回史前无版本缓存或旧版脚本
          const candidateUrls = buildCdnCandidateUrls('dist/anti-archaic.js', targetRef, {
            repo: VERSION_REPO,
            preferredHost: loadPreferredCdnHost(),
            primaryUrl: lastUpdateInfo.moduleUrl
          });
          let verifiedCode = null;
          let verifiedUrl = null;
          let lastRejectMsg = '';
          for (const candidate of candidateUrls) {
            try {
              const fetched = await fetchTextWithTimeout(`${candidate}?t=${Date.now()}`, 8000);
              if (!fetched.ok) {
                lastRejectMsg = `HTTP ${fetched.status}`;
                continue;
              }
              const code = fetched.text;
              const check = validateHotReloadSource(code, SCRIPT_VERSION);
              if (check.ok) {
                verifiedCode = code;
                verifiedUrl = candidate;
                rememberPreferredCdnHost(candidate);
                break;
              }
              lastRejectMsg = check.message;
            } catch (err) {
              lastRejectMsg = err && err.message ? err.message : String(err);
            }
          }
          if (destroyed) return;
          if (!verifiedCode) {
            notify('warning', `热加载已拦截：${lastRejectMsg || '所有源均未通过新版脚本验身'}`);
            return;
          }

          persistSessionState();
          // 绝不把 raw.githubusercontent.com 持久化进 ES Module import，避免刷新后触发 MIME 拦截
          const persistModuleUrl = pickPersistableModuleUrl(verifiedUrl, lastUpdateInfo.moduleUrl, targetRef, VERSION_REPO);

          // 先清理旧模态框，避免 updateScriptTreesWith 触发宿主立刻重建脚本 iframe 时在顶层页面留下死掉的全屏遮罩
          closePanel();

          const persistRes = await persistScriptUpdate(persistModuleUrl, { fullSource: verifiedCode });
          if (destroyed) {
            if (persistRes.reason !== 'destroyed' && persistRes.reason !== 'no-script-api') {
              notify('success', `已更新并固定新版 @${targetRef}`);
            }
            return;
          }

          let loaded = false;
          const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
          const URLApi = win?.URL || (typeof URL !== 'undefined' ? URL : null);
          const BlobCtor = win?.Blob || (typeof Blob !== 'undefined' ? Blob : null);
          if (URLApi && BlobCtor) {
            const blobUrl = URLApi.createObjectURL(new BlobCtor([verifiedCode], { type: 'text/javascript' }));
            try {
              await import(blobUrl);
              loaded = true;
            } catch {
              // 宿主 CSP 限制 blob: import 时，仅当已通过验身的源本身是 jsDelivr 时才尝试直接 import
            } finally {
              try {
                URLApi.revokeObjectURL(blobUrl);
              } catch {
                // ignore
              }
            }
          }
          if (!loaded) {
            const isVerifiedJsDelivr =
              typeof verifiedUrl === 'string' && /^https:\/\/(?:[a-z0-9-]+\.)?jsdelivr\.net\/gh\//i.test(verifiedUrl);
            if (!isVerifiedJsDelivr) {
              throw new Error('宿主 CSP 禁止 blob: 加载且 CDN 源未通过新版验身，请刷新页面或点「复制新版 import 代码」');
            }
            await import(`${verifiedUrl.replace(/[?#].*$/, '')}?t=${Date.now()}`);
          }
          const nextApi = !customEnv ? (g[GLOBAL_KEY] || (hostGlobal ? hostGlobal[GLOBAL_KEY] : null)) : null;
          if (nextApi && nextApi !== api && typeof nextApi.openPanel === 'function') {
            nextApi.openPanel('io');
          }
          if (persistRes.updated) {
            notify('success', `已更新并固定新版 @${targetRef}（已写入酒馆脚本，刷新页面不会回退）`);
          } else {
            notify('warning', `已热加载新版 @${targetRef}，但未能自动修改宿主脚本内容，刷新前请点「复制新版 import 代码」手动更新`);
          }
        } catch (e) {
          notify('warning', `热加载失败：${e && e.message ? e.message : String(e)}`);
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
        return;
      }

      if (action === 'sync-host-script') {
        if (btn.disabled) return;
        const selfSem = parseSemver(SCRIPT_VERSION);
        if (!selfSem) return;
        btn.disabled = true;
        const canonicalSelfUrl = `https://gcore.jsdelivr.net/gh/${VERSION_REPO}@${selfSem.normalized}/dist/anti-archaic.js`;
        try {
          // 若宿主保存的是内嵌完整源码，尝试拉取当前正式版源码一并替换；若为 URL 形式则直接改写 URL
          let selfFullSource = null;
          let needsInlineSource = false;
          const scan = await scanHostScopes(canonicalSelfUrl, {
            onlyIfOlderThan: selfSem.normalized,
            detectOnly: true
          });
          if (destroyed) return;
          if (scan.anyChanged && scan.modes.includes('inline')) {
            needsInlineSource = true;
            const fetchCandidates = buildCdnCandidateUrls('dist/anti-archaic.js', selfSem.normalized, {
              repo: VERSION_REPO,
              preferredHost: loadPreferredCdnHost(),
              primaryUrl: canonicalSelfUrl
            });
            for (const u of fetchCandidates) {
              try {
                const fetched = await fetchTextWithTimeout(`${u}?t=${Date.now()}`, 8000);
                if (!fetched.ok) continue;
                const txt = fetched.text;
                const m = /\bexport\s+const\s+SCRIPT_VERSION\s*=\s*['"]([^'"]+)['"]/.exec(txt);
                if (m && parseSemver(m[1])?.normalized === selfSem.normalized && txt.includes('__ANTI_ARCHAIC_HELPER__')) {
                  selfFullSource = txt;
                  rememberPreferredCdnHost(u);
                  break;
                }
              } catch {
                // ignore
              }
            }
          }
          if (destroyed) return;
          if (needsInlineSource && !selfFullSource) {
            notify('warning', '宿主为内嵌源码模式，但拉取当前版本源码失败，请稍后重试或复制加载代码手动替换');
            return;
          }

          closePanel();
          const res = await persistScriptUpdate(canonicalSelfUrl, {
            fullSource: selfFullSource,
            onlyIfOlderThan: selfSem.normalized
          });
          if (destroyed) {
            if (res.reason !== 'destroyed' && res.reason !== 'no-script-api') {
              notify('success', `已将宿主脚本固定为 ${selfSem.normalized}，刷新页面不再回退`);
            }
            return;
          }
          openPanel('io');
          notify(
            res.updated ? 'success' : 'warning',
            res.updated
              ? `已将宿主脚本固定为 ${selfSem.normalized}，刷新页面不再回退`
              : '未找到可自动更新的旧版脚本项，请复制加载代码手动替换'
          );
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
        return;
      }

      if (action === 'export-file') {
        syncConfigFromStorage();
        const payload = exportConfigData(config);
        const ok = triggerDownloadJson(doc, payload, 'anti-archaic-helper-config.json');
        notify(ok ? 'success' : 'warning', ok ? '已导出配置文件 (.json)' : '当前环境不支持直接下载，请使用复制功能');
        return;
      }

      if (action === 'export-copy') {
        syncConfigFromStorage();
        const payload = exportConfigData(config);
        const text = JSON.stringify(payload, null, 2);
        try {
          const clip = doc.defaultView?.navigator?.clipboard || (typeof navigator !== 'undefined' ? navigator.clipboard : null);
          if (clip && typeof clip.writeText === 'function') {
            await clip.writeText(text);
            notify('success', '已复制配置 JSON 到剪贴板');
          } else {
            clearPendingImportPreview({ hidePreview: true });
            setImportRawVisible(true);
            overlay.querySelector('#aa-import-text').value = text;
            notify('info', '已将导出 JSON 填入下方文本框，可手动复制');
          }
        } catch {
          clearPendingImportPreview({ hidePreview: true });
          setImportRawVisible(true);
          overlay.querySelector('#aa-import-text').value = text;
          notify('info', '剪贴板不可用，已将导出 JSON 填入下方文本框');
        }
        return;
      }

      if (action === 'pick-import-file') {
        overlay.querySelector('#aa-import-file').click();
        return;
      }

      if (action === 'toggle-import-raw') {
        const wrap = overlay.querySelector('#aa-import-raw-wrap');
        const nextVis = !wrap || wrap.style.display === 'none';
        setImportRawVisible(nextVis);
        if (nextVis) overlay.querySelector('#aa-import-text')?.focus?.();
        return;
      }

      if (action === 'import-preview') {
        runImportPreview({ collapseRaw: true, scrollIntoView: true });
        return;
      }

      if (action === 'import-confirm') {
        if (btn.disabled || !pendingImportPreview || !pendingImportMeta) return;
        if (syncConfigFromStorage()) {
          notify('info', '检测到本地配置已更新，已自动刷新差异预览，请重新核对后再确认');
          return;
        }
        const executeImportConfirm = () => {
          if (!pendingImportPreview || !pendingImportMeta) return;
          let s = pendingImportPreview.summary;
          let saveRes = null;
          try {
            saveRes = mutateConfig(latest => {
              const res = importConfigData(pendingImportMeta.rawText, latest, { mode: pendingImportMeta.mode });
              s = res.summary;
              return res.config;
            });
          } catch (e) {
            notify('warning', e && e.message ? e.message : String(e));
            return;
          }
          clearPendingImportPreview({ hidePreview: true });
          overlay.querySelector('#aa-import-text').value = '';
          syncGeneralInputs();
          resetCustomForm();
          editingBuiltinName = null;
          renderAll();
          const msgBox = overlay.querySelector('#aa-import-msg');
          if (saveRes && saveRes.saved) {
            msgBox.style.color = '#6ee7b7';
            const switchNotes = `${config.builtinEnabled ? '' : '内置已总关 ｜ '}${config.customEnabled ? '' : '自定义已总关 ｜ '}`;
            msgBox.textContent = `导入已生效（${switchNotes}白名单 ${s.whitelistCount} 个 ｜ 停用内置 ${s.disabledCount} 条 ｜ 改写内置 ${s.overrideCount} 条 ｜ 自定义 ${s.customRuleCount} 条）`;
            notify('success', '配置导入成功');
          } else {
            msgBox.style.color = '#fde68a';
            msgBox.textContent = '配置已临时应用于当前页面，但写入本地存储失败，刷新后将无法保留（建议导出 JSON 备份）。';
          }
        };

        if (pendingImportMeta.mode === 'replace') {
          const defaultLabel = pendingImportMeta.confirmLabel || btn.textContent || '覆盖现有配置';
          armTwoStep('import-replace-confirm', btn, defaultLabel, '再次点击确认覆盖现有配置', executeImportConfirm);
        } else {
          executeImportConfirm();
        }
        return;
      }

      if (action === 'reset-all') {
        armTwoStep('reset-all', btn, '恢复出厂默认设置', '再次点击确认重置', () => {
          const res = mutateConfig(() => DEFAULT_CONFIG);
          syncGeneralInputs();
          resetCustomForm();
          resetCustomSearch();
          editingBuiltinName = null;
          expandedHistoryRule = null;
          renderAll();
          if (pendingImportPreview || twoStep.isArmed('import-replace-confirm')) {
            disarmTwoStep('import-replace-confirm');
            if (pendingImportPreview) runImportPreview({ collapseRaw: false, scrollIntoView: false });
          }
          btn.textContent = '恢复出厂默认设置';
          btn.classList.remove('arming');
          if (res.saved) {
            notify('success', '已恢复出厂默认设置');
          }
        });
      }
    });

    const mountRoot = doc.documentElement || doc.body;
    mountRoot.appendChild(overlay);
    syncViewportBounds();

    const onVpChange = () => syncViewportBounds();
    const onKeyDown = ev => {
      if (ev.key === 'Escape') closePanel();
    };
    if (uiWin) {
      uiWin.addEventListener('resize', onVpChange);
      uiWin.addEventListener('keydown', onKeyDown);
      if (uiWin.visualViewport) {
        uiWin.visualViewport.addEventListener('resize', onVpChange);
        uiWin.visualViewport.addEventListener('scroll', onVpChange);
      }
    }
    panelCleanup = () => {
      activePanelSyncUi = null;
      if (savedPillTimer) {
        clearTimeout(savedPillTimer);
        savedPillTimer = null;
      }
      if (actionFeedbackTimer) {
        clearTimeout(actionFeedbackTimer);
        actionFeedbackTimer = null;
      }
      twoStep.clearAll();
      if (uiWin) {
        uiWin.removeEventListener('resize', onVpChange);
        uiWin.removeEventListener('keydown', onKeyDown);
        if (uiWin.visualViewport) {
          uiWin.visualViewport.removeEventListener('resize', onVpChange);
          uiWin.visualViewport.removeEventListener('scroll', onVpChange);
        }
      }
    };
  }

  try {
    if (typeof env.appendInexistentScriptButtons === 'function') {
      env.appendInexistentScriptButtons([{ name: BUTTON_NAME, visible: true }]);
    }
    if (typeof env.getButtonEvent === 'function') {
      registerListener(env.getButtonEvent(BUTTON_NAME), () => openPanel('general'));
    } else if (typeof env.eventOnButton === 'function') {
      const ret = env.eventOnButton(BUTTON_NAME, () => openPanel('general'));
      cleanups.push(() => {
        try {
          if (ret && typeof ret.stop === 'function') ret.stop();
        } catch {
          // ignore
        }
      });
    }
  } catch {
    // ignore
  }

  const api = {
    version: SCRIPT_VERSION,
    ruleCount: RULE_COUNT,
    applyAntiArchaic: (text, overrideCfg) => {
      if (!overrideCfg) syncConfigFromStorage();
      return applyAntiArchaic(text, overrideCfg || config);
    },
    getConfig: () => {
      syncConfigFromStorage();
      return normalizeConfig(config);
    },
    setConfig: next => {
      mutateConfig(latest => ({ ...latest, ...next }));
      return normalizeConfig(config);
    },
    exportConfig: () => {
      syncConfigFromStorage();
      return exportConfigData(config);
    },
    previewImportConfig: (raw, opts) => {
      syncConfigFromStorage();
      return previewImportConfigData(raw, config, opts);
    },
    importConfig: (raw, opts) => {
      let res = null;
      mutateConfig(latest => {
        res = importConfigData(raw, latest, opts);
        return res.config;
      });
      return res;
    },
    checkForUpdates: opts => {
      syncConfigFromStorage();
      return checkForUpdates({ userConfig: config, ...opts });
    },
    getHistory: () =>
      historyList.map(h => ({
        ...h,
        hits: Array.isArray(h.hits) ? h.hits.map(x => ({ ...x })) : [],
        details: [...(h.details || [])],
        varBackups: Array.isArray(h.varBackups) ? clonePlainData(h.varBackups) : []
      })),
    processMessage,
    processLatestAssistant,
    sanitizeVariablesNow,
    persistScriptUpdate,
    detectOlderHostScript,
    revertLast,
    openPanel,
    closePanel,
    destroy() {
      if (destroyed) return;
      persistSessionState();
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
      if (!customEnv && g[GLOBAL_KEY] === api) {
        try {
          delete g[GLOBAL_KEY];
        } catch {
          // ignore
        }
      }
      if (!customEnv && hostGlobal && hostGlobal[GLOBAL_KEY] === api) {
        try {
          delete hostGlobal[GLOBAL_KEY];
        } catch {
          // ignore
        }
      }
    }
  };
  apiRef = api;

  if (!customEnv && typeof window !== 'undefined') {
    const storageWins = Array.from(new Set([window, hostGlobal].filter(w => w && typeof w.addEventListener === 'function')));
    if (storageWins.length > 0) {
      const onStorage = ev => {
        if (destroyed) return;
        if (!ev || ev.key === null || ev.key === STORAGE_KEY) {
          syncConfigFromStorage();
        }
      };
      for (const w of storageWins) {
        try {
          w.addEventListener('storage', onStorage);
          cleanups.push(() => {
            try {
              w.removeEventListener('storage', onStorage);
            } catch {
              // ignore
            }
          });
        } catch {
          // ignore
        }
      }
    }
    if (typeof window.addEventListener === 'function') {
      const onFrameUnload = () => {
        try {
          api.destroy();
        } catch {
          // ignore
        }
      };
      window.addEventListener('pagehide', onFrameUnload);
      window.addEventListener('beforeunload', onFrameUnload);
      cleanups.push(() => {
        try {
          window.removeEventListener('pagehide', onFrameUnload);
          window.removeEventListener('beforeunload', onFrameUnload);
        } catch {
          // ignore
        }
      });
    }
    // 沿脚本 iframe 祖先链逐级仅监听直接子节点（不开 subtree），零流式输出开销且全生命周期捕获卸载
    try {
      const frameEl = window.frameElement || null;
      const frameDoc = frameEl ? frameEl.ownerDocument : null;
      const frameWin = frameDoc ? frameDoc.defaultView : null;
      const ObsCtor = (frameWin && frameWin.MutationObserver) || (typeof MutationObserver === 'function' ? MutationObserver : null);
      if (frameEl && frameEl.parentNode && ObsCtor) {
        const ancestorObserver = new ObsCtor(() => {
          if (!frameEl.isConnected) {
            api.destroy();
          }
        });
        for (let p = frameEl.parentNode; p && p !== frameDoc; p = p.parentNode) {
          ancestorObserver.observe(p, { childList: true });
        }
        if (frameDoc) ancestorObserver.observe(frameDoc, { childList: true });
        cleanups.push(() => {
          try {
            ancestorObserver.disconnect();
          } catch {
            // ignore
          }
        });
      }
    } catch {
      // ignore
    }
  }

  if (!customEnv) {
    g[GLOBAL_KEY] = api;
    if (hostGlobal && hostGlobal !== g) {
      try {
        hostGlobal[GLOBAL_KEY] = api;
      } catch {
        // ignore
      }
    }
  }
  return api;
}

// 浏览器 / 酒馆助手加载时自动初始化；Node 环境下无酒馆助手全局对象则静默跳过，仅导出纯函数
initTavernHelper();

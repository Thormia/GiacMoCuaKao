// Các màn chơi. Bản đồ là một chuỗi, mỗi ký tự là một cột rộng 16px:
//   =  mặt đất        -  đất cao 1 bậc     ^  cao 2 bậc     #  cao 3 bậc
//   ~  hồ nước sâu    _  nước nông (đi được) D  cầu tàu gỗ
//   B  thùng/đá chắn  R  đá nhọn (bị thương khi đâm vào)
// x của vật thể tính theo cột.
// Lời thoại: [người nói, câu]. Người nói rỗng là lời dẫn truyện.

const NOTES = {
    n1: { title: 'Bảng tin bến tàu', text: 'TÌM NGƯỜI THÂN. Bốn bạn trẻ ra đảo Mộng Châu du lịch, đến nay chưa về. Ai biết tin xin báo về...<br>Tờ giấy đã ngả vàng, số điện thoại bị nước làm nhòe. Góc dưới có ai đó viết thêm bằng bút bi: "đừng đi đường vòng".' },
    n2: { title: 'Tấm bưu thiếp', text: 'Mặt trước: "Mộng Châu, hòn đảo của những giấc mơ".<br>Mặt sau viết nguệch ngoạc: "Mẹ ơi, ở đây đẹp lắm. Con muốn ở lại luôn."<br>Không có tên người gửi. Con tem chưa đóng dấu.' },
    n3: { title: 'Bia đá trong sân đền', text: 'Chữ khắc đã mòn gần hết, chỉ còn đọc được vài dòng:<br>"Nước giữ người. Đá giữ nước. Đền giữ đá."<br>"...kẻ ăn thịt đồng loại để sống mãi..."<br>"...chớ để chúng ra khỏi ranh giới."' },
    n4: { title: 'Hình chạm trên cột', text: 'Những chiếc đầu lâu được chạm nối nhau thành một vòng tròn quanh cột đá.<br>Nhìn kỹ, bên dưới mỗi đầu lâu không phải xương sống, mà là một chiếc đuôi cá.' },
    n5: { title: 'Sổ tay người nuôi cá', text: 'Ngày 3: hồ số 9 không ăn cám nữa.<br>Ngày 5: ông chủ dặn cho hồ 9 ăn đầu cá, thân thì bỏ. Đầu cá đem bán cho quán mì.<br>Ngày 9: tối qua nghe hồ 9 có tiếng hát.<br>Ngày 12: tôi xin nghỉ. Ông chủ cười, bảo ở đây chưa ai nghỉ được hết.' },
    n6: { title: 'Thẻ đeo du khách', text: 'Thẻ tên của một đoàn du lịch, dây đeo đã mục. Tên người đã nhòe, chỉ còn tấm ảnh thẻ: một người cười rất tươi.<br>Bạn có cảm giác vừa thấy khuôn mặt đó, cách đây vài phút. Dưới một cái hồ.' },
    n7: { title: 'Tấm ảnh', text: 'Ảnh chụp bốn người bạn đứng trước ngôi đền trên dốc. Mặt sau ghi: "Hè năm ấy. Đi đường vòng cho vui!"<br>Đôi mắt của một người trong ảnh bị khoanh tròn bằng mực đỏ.' }
};
const NOTE_ORDER = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7'];

const LEVELS = {
    lv_dream: {
        chapter: 'Giấc mơ', theme: 'dream', music: 'dream', next: 'context_1A', hp: 3,
        map: '=====______---____=====______^^^_____====______=========_____======',
        ents: [
            { t: 'trigger', x: 1, lines: [
                ['', 'Nước. Lạnh ngắt, ngập đến mắt cá chân.'],
                ['', 'Bạn không nhớ mình đã đến đây bằng cách nào.'],
                ['', '(← → hoặc A D để đi · Space hoặc W để nhảy)']
            ] },
            { t: 'trigger', x: 20, sound: 'song', lines: [
                ['', 'Có tiếng hát rất khẽ ở phía trước. Không có lời. Như vọng lên từ dưới đáy nước.']
            ] },
            { t: 'dreamer', x: 60 }
        ]
    },

    lv_island: {
        chapter: 'Chương 1 · Mộng Châu', theme: 'island', music: 'island', next: 'context_2', hp: 3, followers: true,
        map: 'DDDDDDDDDDD=====================--==========B=====---=====================^^^=============',
        ents: [
            { t: 'trigger', x: 1, lines: [
                ['', 'Đảo Mộng Châu, chín giờ sáng.'],
                ['Thúy Hằng', 'Tới rồi tới rồi! Ê chụp hình cái đã!'],
                ['Bảo Dương', 'Chụp gì chụp hoài. Tàu về lúc năm giờ chiều đó, lẹ lên.'],
                ['Vi Trí', '...Tui đói.'],
                ['', '(Lại gần người hoặc đồ vật, bấm E để nói chuyện hay xem xét)']
            ] },
            { t: 'deco', x: 6, kind: 'board' },
            { t: 'note', x: 6, id: 'n1' },
            { t: 'npc', x: 17, who: 'auntie', name: 'Cô bán cá', lines: [
                ['Cô bán cá', 'Mấy đứa du lịch hả? Chiều nay nước lớn, nhớ về sớm nghen.'],
                ['Cô bán cá', 'Mà đừng có ham đi mấy chỗ vắng. Đảo này vắng là vắng lắm.']
            ] },
            { t: 'deco', x: 28, kind: 'stall' },
            { t: 'npc', x: 29, who: 'oldman', name: 'Ông lão', auto: true, give: 'camera', lines: [
                ['Ông lão', 'Con gái. Con gái, lại đây ông coi.'],
                ['Ông lão', 'Cái máy ảnh này cũ rồi, bán hoài không ai mua. Ông cho con đó.'],
                ['Bạn', 'Dạ? Sao ông lại cho con ạ?'],
                ['Ông lão', 'Mắt con đẹp. Người có đôi mắt như con thì nên có thứ gì đó nhìn giùm.'],
                ['Ông lão', 'Nếu nó nháy đỏ hai cái... thì đừng tin cái mình đang thấy nghe con.'],
                ['', 'Bạn nhận chiếc máy ảnh cũ và đeo chéo qua người.']
            ], again: [['Ông lão', 'Đeo cho kỹ nghen con.']] },
            { t: 'deco', x: 38, kind: 'house', color: '#c87a5a' },
            { t: 'note', x: 40, id: 'n2' },
            { t: 'trigger', x: 44, lines: [
                ['Bảo Dương', 'Ê, nhà ở đây sao đóng cửa hết vậy?'],
                ['Thúy Hằng', 'Chắc đi biển hết rồi.'],
                ['Vi Trí', 'Giờ này mà đi biển?']
            ] },
            { t: 'deco', x: 48, kind: 'house', color: '#7aa0b8' },
            { t: 'npc', x: 55, who: 'kid', name: 'Thằng bé', lines: [
                ['Thằng bé', 'Chị ơi, chị đi đền hả?'],
                ['Bạn', 'Ừ, sao em?'],
                ['Thằng bé', 'Mẹ em nói đi đền thì về đường cũ. Đừng đi đường vòng.'],
                ['Bạn', 'Sao vậy?'],
                ['Thằng bé', 'Hông biết. Mẹ em nói vậy à.']
            ] },
            { t: 'deco', x: 64, kind: 'noodle' },
            { t: 'npc', x: 67, who: 'noodle', name: 'Chủ quán mì', lines: [
                ['Chủ quán mì', 'Mì cay đây! Mì hải sản, mì bò, mì cá đủ hết nè.'],
                ['Chủ quán mì', 'Mì cá thì... phải là người ở đây dắt tới mới ngon nghen.']
            ] },
            { t: 'deco', x: 88, kind: 'signpost' },
            { t: 'exit', x: 88, lines: [
                ['Thúy Hằng', 'Ê, nghe nói trên dốc có ngôi đền thiêng lắm. Đi hông?'],
                ['Bảo Dương', 'Đi thì đi. Mà ăn trước hay lên đền trước?']
            ] }
        ]
    },

    lv_temple: {
        chapter: 'Chương 2 · Ngôi đền', theme: 'temple', music: 'temple', hp: 3, followers: true,
        map: '=======-^####################################^^########################',
        ents: [
            { t: 'trigger', x: 1, variant: 'a', lines: [
                ['', 'Ngôi đền nằm trên đỉnh dốc, nhìn xuống đầm nuôi cá.'],
                ['Thúy Hằng', 'Lên lẹ đi rồi còn đi ăn!']
            ] },
            { t: 'trigger', x: 1, variant: 'b', lines: [
                ['', 'Bụng no căng, cả đám leo dốc lên đền.']
            ] },
            { t: 'deco', x: 11, kind: 'torii' },
            { t: 'deco', x: 15, kind: 'pillar' },
            { t: 'deco', x: 22, kind: 'pillar', skull: true },
            { t: 'note', x: 22, id: 'n4' },
            { t: 'trigger', x: 24, lines: [
                ['Bảo Dương', 'Đền gì mà khắc đầu lâu, ghê vậy trời.'],
                ['Vi Trí', 'Không có tượng, không có hương. Vậy thờ cái gì?'],
                ['Thúy Hằng', 'Thôi để tui bỏ tiền công đức cho. Mấy ông dọn dẹp xíu đi.']
            ] },
            { t: 'deco', x: 29, kind: 'stele' },
            { t: 'note', x: 29, id: 'n3' },
            { t: 'deco', x: 33, kind: 'pillar', skull: true },
            { t: 'deco', x: 39, kind: 'donation' },
            { t: 'deco', x: 48, kind: 'pillar' },
            { t: 'npc', x: 56, who: 'keeper', name: 'Người giữ đền', disguise: false, variants: {
                a: [['', 'Người giữ đền đứng ở sân sau. Bà nhìn bạn chằm chằm, không nói gì.']],
                b_fish: [
                    ['Người giữ đền', '...Con ăn cá ở dưới chân dốc rồi hả?'],
                    ['Bạn', 'Dạ... mì cá ạ. Sao vậy cô?'],
                    ['Người giữ đền', 'Thôi. Về đi con. Về đường cũ.']
                ],
                b: [['Người giữ đền', 'Đi đường cũ mà về nghen con. Đừng đi đường vòng.']]
            } },
            { t: 'deco', x: 66, kind: 'torii' },
            { t: 'exit', x: 67, variant: 'a', lines: [
                ['', 'Sau lưng đền là con đường vòng, chạy dọc xuống trại cá.']
            ] },
            { t: 'exit', x: 67, variant: 'b', lines: [
                ['Thúy Hằng', 'Map chỉ đi đường vòng xuống trại cá là ra đường chính gần nhất nè.'],
                ['Bảo Dương', 'Bà kia nói gì kệ bả. Đi!']
            ] }
        ]
    },

    lv_slope: {
        chapter: 'Chương 3 · Con dốc', theme: 'slope', music: 'slope', next: 'context_3', hp: 3, special: 'bike',
        map: '=================================~==========R=======R=======~~=======~========R=======R==========R========R==========R=======~=======~==========R========R========~~==========~=======~=========~========R========~~=======~========================',
        ents: [
            { t: 'trigger', x: 1, lines: [
                ['', 'Đầu con dốc có một cái chòi của người nuôi cá. Xe đạp thuê để sẵn bên cạnh.']
            ] },
            { t: 'deco', x: 4, kind: 'shack' },
            { t: 'note', x: 4, id: 'n5' },
            { t: 'bikes', x: 10, lines: [
                ['Bảo Dương', 'Lên xe! Ôm chặt nha, té là tui hông chịu trách nhiệm à.'],
                ['', '(Xe tự chạy xuống dốc. Space để nhảy qua ổ gà và đá.)']
            ] },
            { t: 'deco', x: 124, kind: 'nosign' },
            { t: 'trigger', x: 122, lines: [
                ['', 'Một tấm bảng viết tay cắm bên đường, dính bùn: "KHÔNG PHẬN SỰ CẤM VÀO".'],
                ['Thúy Hằng', 'Map nói đi thêm 1,3 cây số nữa là ra đường chính!'],
                ['Bảo Dương', 'Chắc thằng khùng nào rào đất thôi. Đi!']
            ] },
            { t: 'crash', x: 232 }
        ]
    },

    lv_rescue: {
        chapter: 'Bờ hồ', theme: 'blood', music: 'pools', next: 'context_3A', hp: 4, knife: true, special: 'rescue',
        map: '=======~~~==~~~=======',
        ents: [
            { t: 'trigger', x: 1, lines: [
                ['', 'Bạn giật balo, rút ra con dao và cây kéo luôn mang theo phòng thân.'],
                ['', 'Tay bạn run lẩy bẩy.'],
                ['', '(J hoặc X để đâm. Đâm con nhân ngư đang bám, rồi đứng sát bạn mình và giữ E để kéo lên.)']
            ] },
            { t: 'friend', x: 7.3, who: 'hang', name: 'Thúy Hằng' },
            { t: 'friend', x: 9.7, who: 'duong', name: 'Bảo Dương' },
            { t: 'friend', x: 14.7, who: 'tri', name: 'Vi Trí' },
            { t: 'lunger', x: 8.5 },
            { t: 'lunger', x: 13.5 }
        ]
    },

    lv_run: {
        chapter: 'Chương 4 · Những cái hồ', theme: 'pools', music: 'pools', next: 'context_3B', hp: 4, knife: true, sprint: true,
        map: '========~~~====~~~~===~~~=====~~~~====~~====~~~~===~~~=====~~~~======~~~====~~~=====~~~~====~~~======~~======~~~========~~~========~~========~~~~===~~~===~~~~===~~~===~~~~======',
        lungers: [0, 62], heads: [0, 92], pretty: 141,
        ents: [
            { t: 'trigger', x: 1, lines: [
                ['', 'Bạn không biết bơi.'],
                ['', 'Bạn quay đầu và chạy.'],
                ['', '(Giữ Shift hoặc K để chạy nhanh và nhảy xa hơn. J để đâm nếu bị vồ.)']
            ] },
            { t: 'checkpoint', x: 35 },
            { t: 'trigger', x: 41, lines: [
                ['', 'Mỗi lần bạn chạy ngang một cái hồ, lại có một cái đầu ngoi lên nhìn theo.'],
                ['', 'Gương mặt chúng mỗi lúc một giống người hơn.']
            ] },
            { t: 'checkpoint', x: 65 },
            { t: 'trigger', x: 96, lines: [
                ['', 'Từ các hồ ở giữa trở đi, mặt nước im phăng phắc.']
            ] },
            { t: 'note', x: 114, id: 'n6' },
            { t: 'deco', x: 114, kind: 'lanyard' },
            { t: 'exit', x: 137, lines: [] }
        ]
    },

    lv_last: {
        chapter: 'Chương 5 · Hồ cuối', theme: 'beauty', music: 'beauty', next: 'context_4', hp: 3, knife: true, sprint: true, tired: true,
        map: '=======~~~======~~~====~~~========~~~=====~~~======~~~====~~~=======~~~=====~~~====~~~=====^^^^^^^',
        beauties: true, pretty: 0,
        ents: [
            { t: 'trigger', x: 1, lines: [
                ['', 'Bạn xốc lại tinh thần.'],
                ['', 'Đừng dừng lại. Đừng nhìn vào mắt họ.'],
                ['', '(Họ chỉ vồ khi bạn đứng yên hay đi chậm gần hồ. Máy ảnh nháy đỏ là có thứ đội lốt người ở gần.)']
            ] },
            { t: 'checkpoint', x: 39 },
            { t: 'note', x: 47, id: 'n7' },
            { t: 'deco', x: 47, kind: 'photo' },
            { t: 'checkpoint', x: 73 },
            { t: 'deco', x: 96, kind: 'doll' },
            { t: 'exit', x: 95, lines: [
                ['', 'Qua hồ nước cuối cùng, bạn đã ra khỏi đám quỷ quái kia.'],
                ['', 'Trên bậc đá có một con búp bê nằm vắt ngang. Nó đang nhìn bạn.']
            ] }
        ]
    },

    lv_gate: {
        chapter: 'Chương 6 · Bến tàu', theme: 'dock', music: 'dock', next: 'ending_true', hp: 3, special: 'escort',
        map: '=========================B=========----=======B====B=================-----==========B=======B=========================',
        ents: [
            { t: 'trigger', x: 1, lines: [
                ['', 'Bến tàu đất liền. Trời đã chạng vạng.'],
                ['', 'Cô gái vẫn bấu chặt tay bạn, mắt van nài.'],
                ['', 'Phía sau, người phụ nữ có vảy ở vành tai đang đi tới. Mỗi lúc một nhanh.'],
                ['', '(Kéo cô gái ra khỏi cổng bến tàu. Đừng để bị bắt kịp. Tránh người đi đường.)']
            ] },
            { t: 'walker', x: 30, who: 'walker1' },
            { t: 'walker', x: 55, who: 'walker2' },
            { t: 'walker', x: 78, who: 'walker1' },
            { t: 'walker', x: 96, who: 'walker2' },
            { t: 'deco', x: 112, kind: 'gate' },
            { t: 'exit', x: 114, lines: [] }
        ]
    }
};

// Hai biến thể của màn đền: đi thẳng (2A) và sau khi ăn mì (2B)
LEVELS.lv_temple_a = Object.assign({}, LEVELS.lv_temple, { variant: 'a', next: 'context_2A' });
LEVELS.lv_temple_b = Object.assign({}, LEVELS.lv_temple, { variant: 'b', next: 'context_2B_12' });
delete LEVELS.lv_temple;

# SCOPE — Vocab App 1.0

## Mục tiêu

Web app giúp người Việt học từ vựng tiếng Anh theo IELTS: học từ mới qua 3 Stage, rồi ôn dài hạn tới khi thuộc.

## Người dùng

- Phải đăng nhập; mỗi tài khoản có tiến độ, lịch ôn, chuỗi ngày và cài đặt riêng. Ai cũng tự đăng ký được, không cần mã mời.

## Tài khoản và đồng bộ

- Username + mật khẩu, không email. Quên mật khẩu: người quản lý chạy `npm run reset-password`. Hướng dẫn cài đặt: `HUONG-DAN-TAI-KHOAN.md`.
- Lưu ngay trong máy rồi gửi lên sau vài giây; mất mạng khi đang mở app vẫn học tiếp, có mạng thì gửi bù.
- Hai máy cùng sửa một mục: bản trả lời mới hơn thắng. Số câu mỗi ngày cộng theo thiết bị. Cài đặt gộp theo từng ô: ô nào đổi sau thì thắng.
- Tiến độ từ trước khi có tài khoản: hỏi một lần, lấy bên tiến xa hơn; bản cũ trên máy giữ lại.
- **Học lại từ đầu:** đưa tài khoản về mặc định (chưa học gì) trên mọi máy, cần có mạng. Máy giữ một bản sao để khôi phục tới khi đăng xuất hoặc đặt lại lần nữa.
- Đăng xuất thì xoá dữ liệu tài khoản khỏi máy sau khi đã gửi xong.

## Từ vựng

- Tự chọn từ và tự soạn nội dung. Hiện có **4.843 từ** và **2.490 cụm từ** (lọc ngày 26/11/2026, rà lại 09/12/2026, xếp lại theo CEFR và bổ sung 16/12/2026, 21–22/12/2026).
- Mỗi từ có: từ, IPA giọng Anh-Anh (mọi từ vựng đã có, điền bằng `scripts/add-ipa.py`; cụm từ không cần IPA), từ loại, nghĩa tiếng Việt, 1 câu ví dụ (Anh + Việt), band. Cụm từ thêm câu ví dụ 2 và 3 (Anh + Việt) cho bài điền câu và chọn khung; đang viết theo từng band (xong band 4.0–5.0, 5.0–6.0 và 6.0–6.5).
- Từ vựng chia theo 7 band (xếp lại 26/11/2026): 4.0–5.0 / 5.0–6.0 / 6.0–6.5 / 6.5–7.0 / 7.0–7.5 / 7.5–8.0 / 8.0+. Cụm từ có thang riêng theo CEFR (từ 16/12/2026, xem mục Cụm từ theo CEFR).
  - Rà lại band của từ vựng 09/12/2026 theo tiêu chí dưới đây (đổi bằng `scripts/set-band.py`), số từ giảm dần theo độ khó; ẩn 15 thuật ngữ lập trình hiếm gặp trong IELTS (downsample, tokenise…, `approved = false`).
  - Tiêu chí: 4.0–5.0 đời thường (A2–B1); 5.0–6.0 chủ đề IELTS phổ biến (B1–B2); 6.0–6.5 trừu tượng thông dụng (B2); 6.5–7.0 học thuật, nối ý trang trọng (B2–C1); 7.0–7.5 học thuật ít gặp (C1); 7.5–8.0 tần suất thấp, nhiều sắc thái (C1–C2); 8.0+ hiếm, chuyên sâu (C2).
  - Từ vựng: 4.450 từ, band 3.0–3.5 cũ đã xoá. Cụm từ: 1.766 cụm (lọc 26/11/2026), chỉ giữ cụm hay gặp và cần cho IELTS; bỏ câu khung dài, cụm quá dài, biến thể lặp của cùng một động từ (giữ 1–2 cụm tiêu biểu), cụm quá hiển nhiên và cụm học thuật hiếm. Cụm bị loại để `approved = false` (vẫn còn trong file, mở lại được). Band 3.0–3.5 cũ lọc chung rồi dồn vào 4.0–5.0.
  - **Bổ sung từ vựng 21/12/2026** theo danh sách động từ / danh từ chủ dự án gửi (395 từ; 178 chưa có trong kho sau khi quy về chính tả Anh-Anh: scrutinize → scrutinise, fulfill → fulfil): thêm 149 từ, đủ IPA, giải thích và cách dùng, band theo tiêu chí ở trên. Bỏ 29 từ: quá cơ bản, dưới band 4.0 hoặc đã xoá cùng band 3.0–3.5 (back, form, please, interest, matter, worry, surprise, upset, trouble, bore, excuse, station, partner, unwrap); hiếm hoặc chuyên ngành hẹp, ít gặp trong IELTS (repatriate, indemnify, litigate, contravene, disburse, underwrite, decrypt, reboot, patch, strategise, fraternise, commune, mortify, superintendent, insecurely).
  - **Đợt 2 (22/12/2026)**: từ đơn trong danh sách mới chỉ có trong cụm từ / họ từ hoặc chưa có (từ công việc, văn phòng, TOEIC): thêm 44 từ (minutes, paperwork, agenda, inventory, onboarding, absenteeism, reimbursement, punctual…; interest chỉ lấy nghĩa tiền lãi, lãi suất). Bỏ 7 từ: order, luggage, partner (quá cơ bản, đã xoá cùng band 3.0–3.5), baggage (cùng nghĩa luggage), supplies (số nhiều của supply đã có), competency (trùng nghĩa competence đã có), superintendent (chức danh kiểu Mỹ, ít gặp IELTS).
  - **Rà lại cụm từ 09/12/2026** (còn 1.307 cụm: 572 / 376 / 205 / 112 / 42, không còn band 7.5 trở lên): chỉ giữ cụm phải biết, hay gặp và phải đi chung với nhau. Bỏ 610 cụm: quá khó hoặc câu học thuật dài tự ghép, ghép tự do (improve health), cụm động từ kèm tân ngữ cụ thể (hand out leaflets), trùng nghĩa, trùng bộ từ vựng. Bật lại 64 cụm đi chung cơ bản bị coi là quá hiển nhiên (make a decision, take a break, do homework, wait for). Cụm bỏ vì trùng thì tiến độ chuyển sang cụm hoặc từ giữ lại (`js/merged.js`).
  - **Cụm từ theo CEFR (16/12/2026):** 5 cấp A1 / A2 / B1 / B2 / C1–C2 (C1 và C2 gộp một cấp); band cũ và mốc đã học cũ tự đổi sang cấp tương ứng, tiến độ từng cụm giữ nguyên. Mỗi cấp có 7 nhóm: phrasal verb, collocation, cụm giới từ, word pattern, cụm cố định & từ nối, thành ngữ, mẫu câu & câu giao tiếp; chủ đề là nhóm, chia phần khoảng 30 cụm rồi xen kẽ các nhóm. Đã đối chiếu danh sách cuối sách Destination B1, B2, C1&C2 (bản chủ dự án mua) để bổ sung: bật lại 53 cụm ẩn, thêm 551 cụm (lọc bỏ mục quá cơ bản và thành ngữ cổ); nghĩa và câu ví dụ tự viết. Bổ sung 21/12/2026 theo danh sách chủ dự án gửi (cụm thời gian / nơi chốn, khung câu học thuật, tính từ + giới từ, collocation IELTS / TOEIC, thành ngữ, cụm giới từ trang trọng): thêm 170 cụm, bật lại 17 cụm ẩn; bỏ cụm ghép tự do (during the meeting, check the schedule…), cụm động từ kèm tân ngữ cụ thể khi đã có dạng gốc, và cụm đã có trong kho từ vựng hay trùng mục có sẵn. Ngày 22/12/2026 thêm 39 cụm (cụm động từ Writing Task 2 như arise from, delve into; cụm giới từ, liên từ trang trọng như as of, now that, in the event that), bật lại 5 cụm ẩn. Số cụm: A1 199, A2 469, B1 586, B2 781, C1–C2 455. Cụm mới không có IPA.
  - **Giới từ đi kèm** (loại `dependent preposition`, chủ đề riêng): động từ / tính từ / danh từ + giới từ cố định (listen to, interested in, suffer from, lack of, increase in); gõ từ còn thiếu che giới từ. Thêm 87 cụm còn thiếu: 62 giới từ đi kèm (3 cụm đổi từ mẫu câu I am interested in / good at / responsible for), cụm động từ cơ bản (turn off, put on, get on), mẫu used to, be used to, would rather, had better, be about to, be supposed to, tend to, be likely to, và for example, because of, a lot of… Cụm mới và cụm bật lại đều có đủ 3 câu ví dụ.
  - Cài đặt cũ tự chuyển tên band: 4.0–4.5 → 4.0–5.0, 5.0 → 5.0–6.0, 7.0+ → 6.5–7.0, 7.5 → 7.0–7.5; 3.0–3.5 bỏ khỏi "đã học" (band đang học về 4.0–5.0). Tiến độ của từ đã xoá bỏ qua.
- Nghĩa và câu ví dụ tự viết, không chép nguyên văn từ điển hay sách IELTS.
- **Giải thích nghĩa và cách dùng** cho từ vựng (cột `explain_vi`, `usage`; thêm bằng `scripts/add-notes.py`): giải thích là 1 câu tiếng Việt, không chứa chính từ đó hay từ cùng họ; cách dùng là mẫu câu, từ hay đi kèm, lưu ý. Đang viết theo thứ tự học (xong band 4.0–5.0; band 5.0–6.0 xong 23 chủ đề đầu, 846/932 từ); từ chưa có thì không hiện.
- **Họ từ** (`data/families.*`, sửa bằng `scripts/add-families.py`), lớp phủ lên từ vựng: tiến độ vẫn tính theo từng từ.
  - Hai tầng: **gốc** Latin / Hy Lạp có nghĩa (tract = kéo) gom các **họ** (attract → attraction, attractive, unattractive; distract → distraction, distracted). Họ không có gốc đáng học thì chỉ là họ từ (care → careful, careless).
  - Từ cơ bản không có trong kho (happy, travel, visit…) vẫn hiện trong họ để tham khảo, không học. Mỗi từ trong kho thuộc tối đa một họ.
  - Đã làm theo từng band: xong cả 7 band (892 họ, 2.215 từ trong kho), thêm 215 từ còn thiếu (`scripts/add-words.py`; IPA giọng Anh-Anh điền bằng `scripts/add-ipa.py`).
  - Thẻ giới thiệu và câu trả lời của dạng đúng của từ hiện họ từ: gốc, cách ghép, các từ trong họ, các họ cùng gốc.
  - **Học theo họ:** từ trong họ được kéo xuống học cùng từ dễ hơn nhưng tối đa 1 bậc band (unattractive 5.0–6.0 học cùng attract ở 4.0–5.0; opportunism 8.0+ chỉ xuống 7.5–8.0, không về 4.0–5.0 cùng opportunity). Các từ cùng họ học ở cùng band thì cùng chủ đề và được giới thiệu liền nhau; từ cùng họ ở band khác vẫn hiện trên thẻ để ôn. Mỗi từ vẫn là một mục: số từ mới mỗi ngày tính từng từ, họ chưa giới thiệu hết thì hôm sau học tiếp phần còn lại trước. Band gốc của từ giữ trong dữ liệu; Kho từ ghi "cùng họ, gốc band …". Số từ để học theo band (sau rà 09/12/2026): 4.0–5.0 có 1.162, 5.0–6.0 có 932, 6.0–6.5 có 933, 6.5–7.0 có 652, 7.0–7.5 có 452, 7.5–8.0 có 343, 8.0+ có 176.
  - Bổ sung 16/12/2026 theo phần dạng từ (word formation) sách Destination B1, B2: thêm 145 dạng từ tham khảo vào họ đã có, tạo 23 họ mới quanh từ trong kho (915 họ). Dạng từ có từ gốc là từ cơ bản không có trong kho thì bỏ qua.
  - Bổ sung 21/12/2026 cùng đợt từ vựng mới: động từ cảm xúc làm đầu họ của tính từ -ed / -ing đã có (annoy → annoyed, annoying; confuse, embarrass, frighten, depress, overwhelm, relieve), thêm 50 họ mới quanh từ vừa thêm (965 họ). Đợt 2 (22/12/2026): nối administrative, accounting, collaborative, speciality vào họ có sẵn, punctual từ tham khảo thành từ trong kho, thêm 16 họ mới (981 họ).

## Band và chủ đề

- Người học **chọn band** để học từ mới; đổi band lúc nào cũng được. Mục đến hạn ôn ở mọi band cùng loại vẫn được ôn.
- Trong mỗi band, từ chia theo **chủ đề**; chủ đề **mở khoá lần lượt**: gặp hết từ của chủ đề đang mở thì mở chủ đề tiếp theo.
- Chủ đề dưới 15 từ gộp vào nhóm "Mixed"; chủ đề trên 60 từ tách thành phần 1, 2, 3…
- Thành tựu:
  - Mỗi chủ đề 3 sao: gặp hết từ / mọi từ vào Stage 4 / mọi từ đã học xong.
  - Mỗi band có mốc 25% / 50% / 75% / 100%.

## Các Stage

- **Stage 1 — Giới thiệu:** chỉ xem thẻ (nghĩa, giải thích nghĩa, cách dùng, ví dụ, họ từ, nút nghe), không có câu hỏi; xem xong vào Stage 2.
- Nút **"Tôi đã biết từ này"** ở góc trên bên phải mọi thẻ (Stage 1 đến 4, trước và sau khi trả lời), hỏi có ôn tiếp ở Stage 4 không: có (vào Stage 4 và ôn ngay trong ngày, hỏi lại trong chính set đó; từ đang ôn thì tính là đúng hoặc giữ lịch vừa hẹn) hoặc không (học xong). Cả hai đều bỏ từ khỏi các set đang học. Mức Biết sơ, Biết nghĩa chọn trong Kho từ. Mục mới chọn "không, coi như đã xong" không tính vào số mục mới mỗi ngày (hôm nay vẫn đủ mục thật sự mới); chọn ôn ở Stage 4 thì vẫn tính.
- Stage 2 và 3: **mỗi dạng câu đủ 2 điểm** (đúng +1, sai không trừ điểm và được hỏi lại sau vài câu) thì qua Stage. Mục hay máy không hỏi được dạng nào thì bỏ dạng đó. Gõ đúng từ / cụm khác cùng nghĩa thì cho gõ lại, không trừ điểm.
- **Stage 2 — Trắc nghiệm nghĩa:** từ → nghĩa, nghĩa → từ; từ vựng thêm nghe → chọn từ (trừ từ thuộc một họ, vì đã có thêm câu dạng đúng của từ); cụm từ không có câu nghe. Câu đầu tiên sau thẻ giới thiệu luôn hỏi nghĩa. Từ vựng: câu từ → nghĩa hiện thêm câu ví dụ tiếng Anh (không bản dịch); câu nghĩa → từ (cả nghĩa → gõ từ) hiện thêm giải thích nghĩa.
- **Stage 3 — Viết lại:**
  - Từ vựng: nghĩa → gõ từ. Từ có họ (trừ từ đầu họ) thêm **dạng đúng của từ**: câu ví dụ có chỗ trống, gợi ý bằng từ đầu họ viết hoa ("The city is ___ to young people… (ATTRACT)"). Trắc nghiệm với các từ khác trong họ nếu có ít nhất 2 đáp án sai và câu dùng đúng dạng gốc của từ; không thì tự gõ đúng dạng trong câu (supporters). Gõ từ chưa chia (supporter, threaten thay cho threatens) thì báo và cho gõ lại một lần, không trừ điểm; câu trả lời hiện "Đáp án trong câu".
  - Điền câu và chọn khung dùng câu ví dụ 2, 3 (khác câu ở thẻ giới thiệu, tránh câu vừa hỏi); cụm chưa có câu 2, 3 thì dùng câu 1 và giấu bản dịch.
  - Cụm có câu ví dụ: **điền cụm vào câu ví dụ** (chọn 1 trong 4), thêm một dạng viết: cụm ngắn (đến 4 từ) gõ từ còn thiếu, cụm dài (từ 5 từ) xếp từ thành cụm. Cụm ngắn không che được từ nào thì nghĩa → gõ cả cụm.
  - Cụm không có câu ví dụ: gõ từ còn thiếu, và nghĩa → gõ cả cụm (cụm ngắn) hoặc xếp từ thành cụm (cụm dài).
  - Khung có "…": gõ từ còn thiếu và **chọn khung cho câu ví dụ** (chọn 1 trong 4, không hiện bản dịch; đáp án sai cùng số chỗ trống). Không xếp từ.
  - Gõ từ còn thiếu che một từ nội dung; collocation che từ đi kèm đứng trước (make / raise / heavy...); phrasal verb che tiểu từ.
- **Gõ sai một chữ** (thiếu, thừa, sai hoặc đảo hai chữ cạnh nhau) ở đáp án từ 6 chữ trở lên: báo "gần đúng", cho gõ lại một lần, không trừ điểm; chữ gõ ra là mục khác trong kho (affect / effect) thì vẫn tính sai.
- **Ngày gặp lần đầu chỉ học Stage 1 và 2** (từ vựng và cụm từ): đủ điểm Stage 2 thì chờ, hôm sau mới học Stage 3. Ngoài ra không giới hạn theo ngày. "Tôi đã biết" vẫn vào Stage 4 hoặc xong ngay.
- **Stage 4 — Ôn dài hạn:** **FSRS 90%**, cách tối đa **180 ngày**; luôn đúng thì ôn sau 3 → 14 → 57 → 180 ngày.
  - Mỗi lần ôn hỏi 1 câu, chọn ngẫu nhiên trong các dạng; không trắc nghiệm.
  - Từ vựng: nghĩa → gõ từ; từ có họ thêm gõ dạng đúng của từ. Cụm từ không có gõ từ còn thiếu: nghĩa → gõ cả cụm (cụm ngắn, khung) hoặc xếp từ thành cụm (cụm dài); cụm có câu ví dụ thêm **gõ cụm vào câu** (đúng dạng trong câu hoặc dạng gốc).
  - Mỗi ngày ôn tối đa một số mục cho mỗi loại (từ vựng / cụm từ): mặc định **tự động = 10 × số mục mới mỗi ngày, ít nhất 50**; người học đặt riêng trong Cài đặt (50–500). Ưu tiên mục sắp quên nhất, còn lại để hôm sau. Còn mục để hôm sau thì hôm nay không học mục mới; tồn quá nửa giới hạn thì học nửa số mục mới.
  - Ôn sai: FSRS rút ngắn khoảng cách, ôn lại sớm.
  - Tiến độ theo mốc cũ giữ nguyên ngày ôn, lần ôn kế chuyển sang FSRS.
  - Đúng ở lần ôn 180 ngày, hoặc chọn **"Không, coi như đã xong"**: **Đã xong**.
  - Từ đã học xong có thể đưa về học lại.

## Cấp độ đã học

- Màn chào hỏi đã học đến band nào (riêng từ vựng và cụm từ). Sau đó đánh dấu **từng band** trong Cài đặt, hoặc band đó và mọi band thấp hơn:
  - **Đã học xong, không ôn:** không hỏi lại. Tiến độ gốc không bị xoá; **bỏ đánh dấu** là trở lại.
  - **Đã học, ôn ở Stage 4:** mục chưa tới Stage 4 vào Stage 4, rải 20 mục mỗi ngày từ ngày mai.
  - **Đưa về chưa học:** xoá tiến độ của band.
- **Hoàn tác** 10 lần đánh dấu gần nhất (band và từng mục) trên máy đang dùng; mục đã học tiếp sau đó thì giữ nguyên.
- **Mức từng mục:** đổi bất cứ lúc nào trong Kho từ; mức tự chọn thắng band đã đánh dấu.
- **Kho từ:** lọc theo mức, band, loại; "Luyện" tối đa 20 mục trong danh sách đã lọc, không đổi điểm và lịch ôn. Xem theo **họ từ**: mỗi họ một thẻ (gốc, cách ghép, từng từ kèm mức), tìm theo từ, nghĩa hoặc gốc, lọc theo band.

## Buổi học

- Mỗi **loại (từ vựng / cụm từ) + band** là một lộ trình riêng: luyện và mục mới lấy đúng band đang chọn, ôn đến hạn lấy mọi band cùng loại. Từ vựng và cụm từ không trộn vào nhau. Số mục mới mỗi ngày tính riêng từng lộ trình. Lộ trình khác đang học dở hiện ở Trang chủ và màn Học để chuyển sang.
- Việc còn lại trong ngày của lộ trình (ôn đến hạn, luyện Stage 2–3, mục mới) chia thành các **set**; số câu mỗi set tự đặt trong Cài đặt (10–100, mặc định 20).
- Mỗi set trộn đều ba loại; phần ôn tối đa khoảng 40% để ôn xong ở các set đầu.
- Còn mục mới thì mỗi set giới thiệu từ 2 mục mới trở lên; luyện rải trên nhiều mục. Phần cuối ngày còn ít (dưới khoảng 30% set) thì gộp vào set trước, không để set chỉ một hai câu.
- Mỗi set chỉ giới thiệu một phrasal verb mới cho mỗi động từ.
- Thẻ giới thiệu, câu từ → nghĩa và câu nghe đọc từ ngay khi hiện ra; các câu khác đọc từ / cụm sau khi trả lời (chọn đáp án, bấm Kiểm tra) để không lộ đáp án.
- Enter hoặc Space: ở thẻ giới thiệu, lần đầu mở nghĩa và ví dụ, lần sau qua thẻ; sau khi trả lời thì qua thẻ tiếp theo.
- Thứ tự thẻ ngẫu nhiên, không xoay vòng: mục mới giới thiệu rải dần, ưu tiên đổi dạng câu và không lặp lại cặp từ đã đi liền nhau.
- Cùng một từ không hỏi 2 lần liền nhau (cách ít nhất 3 câu, câu đầu sau thẻ giới thiệu 2 câu); trả lời sai thì hỏi lại sau 3–5 câu.
- Cuối set chỉ còn một từ thì chen câu luyện thêm, không tính điểm, của từ khác đã gặp trong set (tối đa 8 câu mỗi set).

## Cài đặt

- **Band đã học**, **số mục mới mỗi ngày** (từ vựng và cụm từ riêng, 0–100), **số mục ôn tối đa mỗi ngày** (tự động hoặc tự đặt) và **số câu mỗi set**. Chọn từ vựng / cụm từ và band đang học ở màn Học.
- Hiện kèm ước lượng **thời gian học mỗi ngày** và **số ngày để xong một band**.

## Trang tiến độ

- Số từ ở từng Stage, số từ đã học xong, số ngày học liên tiếp.
- Tiến độ từng band (%) và danh sách chủ đề kèm sao.

## Giao tiếp (đang làm)

- Lộ trình riêng ngang IELTS: tiếng Anh hằng ngày, 3 cấp A2 / B1 / B2, mỗi cấp chia tình huống mở khoá lần lượt (như chủ đề, không gộp / tách theo số mục). Khoảng 1.500 mục: từ, cụm từ, mẫu câu, hội thoại ngắn. Danh sách tình huống: `GIAO-TIEP.md`.
- Chọn lộ trình ở màn Học (và màn chào): **IELTS** (rồi từ vựng / cụm từ, theo band) hoặc **Giao tiếp** (theo cấp). Số mục mới mỗi ngày, ôn tối đa đặt riêng cho Giao tiếp.
- Dữ liệu: `data/talk.csv` (sửa ở đây, chạy `scripts/talk-json.py` để kiểm tra và ghi `talk.json`); tình huống và hội thoại ở `data/talk-situations.json`.
  - Mục mới (id `t0001`…): từ, cụm (phrasal verb…) hoặc mẫu câu; có nghĩa, giải thích, cách dùng, 1–3 câu ví dụ, từ Anh-Anh tương ứng, sắc thái (thân mật / trung tính / lịch sự / trang trọng) kèm cách nói khác, và câu người kia nói (mẫu câu dùng để đáp).
  - Dòng `ref`: mục có sẵn trong kho IELTS, giữ id nên **tiến độ chung**; chỉ thêm cách viết và IPA Mỹ. Mục đã học (hay đánh dấu xong) bên IELTS thì không giới thiệu lại nhưng vẫn tính là đã gặp. Mục riêng của Giao tiếp không có band IELTS.
  - Thứ tự dòng trong mỗi tình huống là thứ tự giới thiệu. Tình huống chưa có mục thì chưa hiện.
  - `loose`: câu đáp dùng được trong nhiều tình huống (Same here, No worries, câu chào tạm biệt…), không dùng làm đáp án sai của bài chọn câu đáp.
- Tiếng Anh-Mỹ: Giao tiếp hiện cách viết, IPA và giọng đọc Mỹ (cả câu ví dụ, theo bảng `data/us-spelling.json`, tạo bằng `scripts/us-spelling.py`); IELTS giữ Anh-Anh. Gõ cách viết còn lại (colour / color) vẫn chấm đúng ở cả hai lộ trình. Thẻ giới thiệu ghi từ Anh-Anh khi khác (apartment — Anh-Anh: flat).
- Ôn đến hạn ở lộ trình Giao tiếp: mọi mục thuộc Giao tiếp (cả mục dùng chung). Mục dùng chung cũng đến hạn ở lộ trình IELTS cùng loại, ôn ở đâu cũng được.
- Mẫu câu học qua Stage 1–4 như cụm từ (khung có "..." như khung). Dạng câu thêm:
  - **Chọn câu đáp phù hợp** (Stage 2, mẫu câu có câu người kia nói): nghe / đọc câu người kia nói, chọn câu đáp trong 4. Đáp án sai ưu tiên mẫu câu của tình huống khác cùng cấp; không lấy câu `loose`, và người kia không hỏi thì không lấy câu hỏi (hỏi tiếp chuyện cũng là cách đáp).
  - **Điền vào hội thoại** (Stage 3, mục có lượt nói trong hội thoại): đoạn hội thoại để trống một lượt, chọn trong 4 lượt nói.
- Hội thoại là bài đọc: nút "Hội thoại" ở tình huống đã mở (màn Học và Trang chủ), nghe từng lượt hoặc cả bài, bản dịch ẩn / hiện.
- Làm theo thứ tự: khung app + cấp A2 (xong cả 9 tình huống), rồi B1, B2 theo chủ đề TOEIC (từ vựng, ngữ pháp, dạng bài kiểu Part 2 và Part 5–6).

## Ngoài phạm vi 1.0

AI · mức kỹ lưỡng · ngữ pháp, đọc, viết, nói · app điện thoại · bảng xếp hạng.

Cụm từ (phrasal verb, collocation, cụm nối ý, thành ngữ) đã vào 1.0, học riêng với từ vựng. Chỉ mục `approved` hiện cho người học.

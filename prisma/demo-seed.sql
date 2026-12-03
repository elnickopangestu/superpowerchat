-- Data demo (6 profil contoh). Semua id berawalan "demo_" supaya hanya baris demo yang tersentuh.
-- Aman dijalankan ulang: menghapus baris demo lama lalu mengisi ulang. Tidak menyentuh akun asli.
DELETE FROM "Notification" WHERE id LIKE 'demo_%';
DELETE FROM "DirectMessage" WHERE id LIKE 'demo_%';
DELETE FROM "Conversation" WHERE id LIKE 'demo_%';
DELETE FROM "Claim" WHERE id LIKE 'demo_%';
DELETE FROM "Status" WHERE id LIKE 'demo_%';
DELETE FROM "Follow" WHERE id LIKE 'demo_%';
DELETE FROM "Ledger" WHERE id LIKE 'demo_%';
DELETE FROM "User" WHERE id LIKE 'demo_%';


INSERT INTO "User" (id,email,username,name,bio,category,"isVerified","chatPrice","kreditTersedia","kreditTerkunci","totalEarned","totalSupported","updatedAt")
VALUES ('demo_u1','sari_gamer@demo.superpowerchat.local','sari_gamer','Sari Putri','Streamer gim santai. Main bareng, ngobrol bareng. Tanya apa saja soal strategi!','GAMING',true,15000,200,0,200,0,now());
INSERT INTO "User" (id,email,username,name,bio,category,"isVerified","chatPrice","kreditTersedia","kreditTerkunci","totalEarned","totalSupported","updatedAt")
VALUES ('demo_u2','chef_budi@demo.superpowerchat.local','chef_budi','Budi Santoso','Masak rumahan yang gampang ditiru. Resep tiap minggu.','MASAK',false,10000,85300,15000,300,0,now());
INSERT INTO "User" (id,email,username,name,bio,category,"isVerified","chatPrice","kreditTersedia","kreditTerkunci","totalEarned","totalSupported","updatedAt")
VALUES ('demo_u3','maya_musik@demo.superpowerchat.local','maya_musik','Maya Lestari','Penulis lagu dan vokalis. Belajar musik itu menyenangkan.','MUSIK',true,25000,40200,0,40200,0,now());
INSERT INTO "User" (id,email,username,name,bio,category,"isVerified","chatPrice","kreditTersedia","kreditTerkunci","totalEarned","totalSupported","updatedAt")
VALUES ('demo_u4','dimas_bisnis@demo.superpowerchat.local','dimas_bisnis','Dimas Pratama','Pengusaha UMKM. Senang berbagi pengalaman usaha kecil.','BISNIS',false,50000,1980000,0,0,600,now());
INSERT INTO "User" (id,email,username,name,bio,category,"isVerified","chatPrice","kreditTersedia","kreditTerkunci","totalEarned","totalSupported","updatedAt")
VALUES ('demo_u5','rina_edu@demo.superpowerchat.local','rina_edu','Rina Wulandari','Guru dan kreator edukasi. Belajar efektif tanpa stres.','EDUKASI',false,12000,0,0,0,0,now());
INSERT INTO "User" (id,email,username,name,bio,category,"isVerified","chatPrice","kreditTersedia","kreditTerkunci","totalEarned","totalSupported","updatedAt")
VALUES ('demo_u6','andi_fans@demo.superpowerchat.local','andi_fans','Andi Wijaya','Suka mendukung kreator favorit. Penikmat musik dan gim.','LAINNYA',false,10000,440000,0,0,100,now());
INSERT INTO "Status" (id,"authorId",body,"viewCount","isGlobal","perClaimAmount","targetCount","claimedCount",budget,"globalState","globalExpiresAt","createdAt")
VALUES ('demo_s1','demo_u4','Lagi bagi-bagi buat yang mau ngobrol soal usaha kecil. Balas dengan cerita usahamu ya!',1240,true,200,100,3,20000,'ACTIVE',now() + interval '20 hours',now() - interval '1 hour');
INSERT INTO "Status" (id,"authorId",body,"viewCount","isGlobal","perClaimAmount","targetCount","claimedCount",budget,"globalState","globalExpiresAt","createdAt")
VALUES ('demo_s2','demo_u6','Kasih semangat buat kreator favoritmu, balas apa saja yang kamu suka.',310,true,100,100,1,10000,'ACTIVE',now() + interval '18 hours',now() - interval '3 hours');
INSERT INTO "Status" (id,"authorId",body,"viewCount","isGlobal","perClaimAmount","targetCount","claimedCount",budget,"globalState","globalExpiresAt","createdAt")
VALUES ('demo_s3','demo_u1','Main ranked malam ini, ada yang mau ikut nonton?',860,false,0,0,0,0,'NONE',NULL,now() - interval '2 hours');
INSERT INTO "Status" (id,"authorId",body,"viewCount","isGlobal","perClaimAmount","targetCount","claimedCount",budget,"globalState","globalExpiresAt","createdAt")
VALUES ('demo_s4','demo_u2','Resep nasi goreng kampung versi 10 menit, rahasianya di api besar.',520,false,0,0,0,0,'NONE',NULL,now() - interval '5 hours');
INSERT INTO "Status" (id,"authorId",body,"viewCount","isGlobal","perClaimAmount","targetCount","claimedCount",budget,"globalState","globalExpiresAt","createdAt")
VALUES ('demo_s5','demo_u3','Lagu baru lagi digarap, nanti malam saya cuplik sedikit.',1430,false,0,0,0,0,'NONE',NULL,now() - interval '4 hours');
INSERT INTO "Status" (id,"authorId",body,"viewCount","isGlobal","perClaimAmount","targetCount","claimedCount",budget,"globalState","globalExpiresAt","createdAt")
VALUES ('demo_s6','demo_u5','Tips belajar efektif: 25 menit fokus, 5 menit istirahat.',390,false,0,0,0,0,'NONE',NULL,now() - interval '6 hours');
INSERT INTO "Status" (id,"authorId",body,"viewCount","isGlobal","perClaimAmount","targetCount","claimedCount",budget,"globalState","globalExpiresAt","createdAt")
VALUES ('demo_s7','demo_u4','Modal kecil, mulai dari yang kamu kuasai dulu.',700,false,0,0,0,0,'NONE',NULL,now() - interval '1 day');
INSERT INTO "Status" (id,"authorId",body,"viewCount","isGlobal","perClaimAmount","targetCount","claimedCount",budget,"globalState","globalExpiresAt","createdAt")
VALUES ('demo_s8','demo_u1','Terima kasih sudah mampir ke profilku!',150,false,0,0,0,0,'NONE',NULL,now() - interval '2 days');
INSERT INTO "Claim" (id,"statusId","claimerId","replyBody",amount) VALUES ('demo_c1','demo_s1','demo_u1','Seru banget idenya, makasih kak',200);
INSERT INTO "Claim" (id,"statusId","claimerId","replyBody",amount) VALUES ('demo_c2','demo_s1','demo_u2','Aku jualan nasi goreng kecil-kecilan',200);
INSERT INTO "Claim" (id,"statusId","claimerId","replyBody",amount) VALUES ('demo_c3','demo_s1','demo_u3','Semangat terus kak Dimas',200);
INSERT INTO "Claim" (id,"statusId","claimerId","replyBody",amount) VALUES ('demo_c4','demo_s2','demo_u2','Terima kasih kak, semangat juga',100);
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f1','demo_u6','demo_u1');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f2','demo_u6','demo_u2');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f3','demo_u6','demo_u3');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f4','demo_u6','demo_u5');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f5','demo_u6','demo_u4');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f6','demo_u4','demo_u1');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f7','demo_u4','demo_u3');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f8','demo_u4','demo_u5');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f9','demo_u1','demo_u3');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f10','demo_u1','demo_u2');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f11','demo_u2','demo_u1');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f12','demo_u2','demo_u3');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f13','demo_u3','demo_u1');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f14','demo_u5','demo_u3');
INSERT INTO "Follow" (id,"followerId","followingId") VALUES ('demo_f15','demo_u5','demo_u1');
INSERT INTO "Conversation" (id,"initiatorId","recipientId",state,"expiresAt","lastMessageAt") VALUES
('demo_cv1','demo_u6','demo_u3','VIP',now() + interval '1 hour',now() - interval '30 minutes'),
('demo_cv2','demo_u2','demo_u1','REQUEST',now() + interval '20 hours',now() - interval '4 hours');
INSERT INTO "DirectMessage" (id,"conversationId","authorId",body,amount,"createdAt") VALUES
('demo_m1','demo_cv1','demo_u6','Kak Maya, boleh minta tips bikin lagu?',25000,now() - interval '3 hours'),
('demo_m2','demo_cv1','demo_u3','Boleh banget, mulai dari melodi sederhana dulu ya',0,now() - interval '2 hours'),
('demo_m3','demo_cv1','demo_u6','Terima kasih kak, aku coba malam ini',25000,now() - interval '30 minutes'),
('demo_m4','demo_cv2','demo_u2','Kak Sari, mau kolaborasi konten masak sambil main?',15000,now() - interval '4 hours');
INSERT INTO "Ledger" (id,"userId",type,amount,"balanceAfter",description) VALUES
('demo_l1','demo_u4','TOPUP',2000000,2000000,'Saldo demo'),
('demo_l2','demo_u4','GLOBAL_SEND',-20000,1980000,'Send to Global: 100 orang x Rp200'),
('demo_l3','demo_u6','TOPUP',500000,500000,'Saldo demo'),
('demo_l4','demo_u6','GLOBAL_SEND',-10000,490000,'Send to Global: 100 orang x Rp100'),
('demo_l5','demo_u6','MESSAGE_SENT',-25000,465000,'Pesan ke maya_musik'),
('demo_l6','demo_u6','MESSAGE_SENT',-25000,440000,'Pesan VIP ke maya_musik'),
('demo_l7','demo_u3','CLAIM_EARN',200,200,'Claim status Global'),
('demo_l8','demo_u3','MESSAGE_RECEIVED',20000,20200,'Pesan diterima'),
('demo_l9','demo_u3','MESSAGE_RECEIVED',20000,40200,'Pesan diterima'),
('demo_l10','demo_u1','CLAIM_EARN',200,200,'Claim status Global'),
('demo_l11','demo_u2','TOPUP',100000,100000,'Saldo demo'),
('demo_l12','demo_u2','MESSAGE_SENT',-15000,85000,'Pesan (dikunci sampai dibalas)'),
('demo_l13','demo_u2','CLAIM_EARN',200,85200,'Claim status Global'),
('demo_l14','demo_u2','CLAIM_EARN',100,85300,'Claim status Global');
INSERT INTO "Notification" (id,"userId","actorId",type,amount,text) VALUES
('demo_n1','demo_u3','demo_u6','MESSAGE',25000,'Kak Maya, boleh minta tips bikin lagu?'),
('demo_n2','demo_u1','demo_u2','MESSAGE',15000,'Kak Sari, mau kolaborasi konten masak sambil main?'),
('demo_n3','demo_u1','demo_u6','FOLLOW',0,''),
('demo_n4','demo_u3','demo_u1','FOLLOW',0,''),
('demo_n5','demo_u4','demo_u1','CLAIM',200,'Seru banget idenya, makasih kak'),
('demo_n6','demo_u1','demo_u4','EARN',200,'Claim berhasil'),
('demo_n7','demo_u3','demo_u5','MENTION',0,'Kak @maya_musik lagunya bagus banget'),
('demo_n8','demo_u6','demo_u3','MESSAGE',0,'Boleh banget, mulai dari melodi sederhana dulu ya');
INSERT INTO "Notification" (id,"userId","actorId",type,"statusId",amount,text) VALUES
('demo_n9','demo_u2','demo_u6','EARN','demo_s2',100,'Claim berhasil'),
('demo_n10','demo_u6','demo_u2','CLAIM','demo_s2',100,'Terima kasih kak, semangat juga');

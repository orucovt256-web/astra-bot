const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, getVoiceConnection } = require('@discordjs/voice');
const play = require('play-dl');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.DirectMessages
    ]
});

// Hafızalar
const duellolar = new Map();
const afkKullanicilar = new Map();
const etkinlikKatilanlar = new Set();
const player = createAudioPlayer();

// Spam ve reklam koruması
const yasakliKelimeler = ['discord.gg/', 'http://', 'https://', 'kufur1', 'kufur2'];

client.once('ready', () => {
    console.log(`🚀 Astra Bot başarıyla aktif oldu: ${client.user.tag}`);
    client.user.setActivity('a!yardim | Astra Bot');
});

// --- 📋 LOG SİSTEMİ (Mesaj Silinme) ---
client.on('messageDelete', message => {
    if (!message.guild || message.author?.bot) return;

    const logKanali = message.guild.channels.cache.find(ch => ch.name === 'log' || ch.name === 'bot-log');
    if (!logKanali) return;

    const logEmbed = new EmbedBuilder()
        .setColor('#ff9900')
        .setTitle('🗑️ Mesaj Silindi')
        .addFields(
            { name: '👤 Kullanıcı', value: `${message.author} (${message.author.tag})`, inline: true },
            { name: '📁 Kanal', value: `${message.channel}`, inline: true },
            { name: '💬 Silinen Mesaj', value: message.content || '[Metin yok / Resim veya Dosya]', inline: false }
        )
        .setTimestamp();

    logKanali.send({ embeds: [logEmbed] });
});

// --- HOŞ GELDİN MESAJI ---
client.on('guildMemberAdd', member => {
    const kanal = member.guild.systemChannel || member.guild.channels.cache.find(ch => ch.name === 'sohbet' || ch.name === 'chat' || ch.name === 'genel');
    if (!kanal) return;

    const hosgeldinEmbed = new EmbedBuilder()
        .setColor('#00ff00')
        .setTitle('🎉 Sunucuya Yeni Biri Katıldı!')
        .setDescription(`Aramıza hoş geldin ${member}! Seninle birlikte **${member.guild.memberCount}** kişi olduk. 🚀`)
        .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
        .setTimestamp();

    kanal.send({ embeds: [hosgeldinEmbed] });
});

// --- 📋 FORM VE DÜĞME (MODAL) YÖNETİMİ ---
client.on('interactionCreate', async interaction => {
    // 1. "Başvuru Yap" butonuna basıldığında formu açar[cite: 2]
    if (interaction.isButton() && interaction.customId === 'basvuru_ac') {
        const modal = new ModalBuilder()
            .setCustomId('basvuru_modal')
            .setTitle('Yetkili Başvuru Formu');

        const adYasInput = new TextInputBuilder()
            .setCustomId('ad_yas')
            .setLabel('İsim ve Yaş? (Ses Teyit Alıyoruz)')
            .setPlaceholder('Örn: Tural / 18')
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

        const tecrubeInput = new TextInputBuilder()
            .setCustomId('tecrube')
            .setLabel('Discord Tecrübesi & Neden Yetkili?')
            .setPlaceholder('Tecrübelerini ve neden yetkili olmak istediğini yaz.')
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true);

        const aktiflikInput = new TextInputBuilder()
            .setCustomId('aktiflik')
            .setLabel('Gün içerisindeki aktiflik süren?')
            .setPlaceholder('Örn: Günde 3-4 saat / Hafta sonları daha fazla')
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

        const owoYardimInput = new TextInputBuilder()
            .setCustomId('owo_yardim')
            .setLabel('Bize OwO yardımında ola bilecemisin?')
            .setPlaceholder('Örn: Evet, OwO botunu iyi biliyorum.')
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

        const ticketBakmaInput = new TextInputBuilder()
            .setCustomId('ticket_bakma')
            .setLabel('Ticketlere baxa bilecekmisin?')
            .setPlaceholder('Örn: Evet, aktif olarak ticketlere bakabilirim.')
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

        modal.addComponents(
            new ActionRowBuilder().addComponents(adYasInput),
            new ActionRowBuilder().addComponents(tecrubeInput),
            new ActionRowBuilder().addComponents(aktiflikInput),
            new ActionRowBuilder().addComponents(owoYardimInput),
            new ActionRowBuilder().addComponents(ticketBakmaInput)
        );

        await interaction.showModal(modal);
    }

    // 2. Form gönderildiğinde verileri log kanalına iletir
    if (interaction.isModalSubmit() && interaction.customId === 'basvuru_modal') {
        const adYas = interaction.fields.getTextInputValue('ad_yas');
        const tecrube = interaction.fields.getTextInputValue('tecrube');
        const aktiflik = interaction.fields.getTextInputValue('aktiflik');
        const owoYardim = interaction.fields.getTextInputValue('owo_yardim');
        const ticketBakma = interaction.fields.getTextInputValue('ticket_bakma');

        await interaction.reply({ content: '✅ Başvurunuz başarıyla yetkililere gönderildi!', ephemeral: true });

        const logKanali = interaction.guild.channels.cache.find(ch => ch.name === 'log' || ch.name === 'bot-log' || ch.name === 'basvuru-log');
        if (logKanali) {
            const yetkiliRolu = interaction.guild.roles.cache.find(r => r.name === 'Yetkili' || r.name === 'Moderatör');
            const etiketMetin = yetkiliRolu ? `${yetkiliRolu}` : '@Yetkili';

            const sonucEmbed = new EmbedBuilder()
                .setColor('#ffcc00')
                .setTitle('📥 Yeni Yetkili Başvurusu Geldi!')
                .addFields(
                    { name: '👤 Kullanıcı', value: `${interaction.user} (${interaction.user.tag})`, inline: false },
                    { name: '📝 İsim ve Yaş', value: adYas, inline: false },
                    { name: '💬 Tecrübe & Neden', value: tecrube, inline: false },
                    { name: '⏱️ Aktiflik Süresi', value: aktiflik, inline: false },
                    { name: '🦉 OwO Yardımı', value: owoYardim, inline: false },
                    { name: '🎫 Ticket Bakma Durumu', value: ticketBakma, inline: false }
                )
                .setTimestamp();

            const kararRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`basvuru_kabul_${interaction.user.id}`)
                    .setLabel('Kabul Et')
                    .setStyle(ButtonStyle.Success)
                    .setEmoji('✅'),
                new ButtonBuilder()
                    .setCustomId(`basvuru_red_${interaction.user.id}`)
                    .setLabel('Reddet')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji('❌')
            );

            logKanali.send({ content: `🔔 Yeni başvuru var, ${etiketMetin} göz atın!`, embeds: [sonucEmbed], components: [kararRow] });
        }
    }

    // 3. Yetkili Kabul Et / Reddet düğmesine basınca
    if (interaction.isButton() && (interaction.customId.startsWith('basvuru_kabul_') || interaction.customId.startsWith('basvuru_red_'))) {
        if (!interaction.member.permissions.has('Administrator') && !interaction.member.roles.cache.some(r => r.name === 'Yetkili' || r.name === 'Moderatör')) {
            return interaction.reply({ content: '❌ Bu düğmeyi kullanmak için yetkin yok!', ephemeral: true });
        }

        const islemYapan = interaction.user;
        const [islem, _, hedefUserId] = interaction.customId.split('_');
        const eskiEmbed = interaction.message.embeds[0];
        const yeniEmbed = EmbedBuilder.from(eskiEmbed);

        const hedefUye = await interaction.guild.members.fetch(hedefUserId).catch(() => null);

        if (islem === 'kabul') {
            yeniEmbed.setColor('#00ff00');
            yeniEmbed.addFields({ name: '📌 Sonuç', value: `✅ **Kabul edildi** (${islemYapan} tarafından)`, inline: false });

            if (hedefUye) {
                await hedefUye.send('🎉 Tebrikler! Yetkili başvurunuz **kabul edildi!**').catch(() => {});
            }
        } else {
            yeniEmbed.setColor('#ff0000');
            yeniEmbed.addFields({ name: '📌 Sonuç', value: `❌ **Reddedildi** (${islemYapan} tarafından)`, inline: false });

            if (hedefUye) {
                await hedefUye.send('❌ Üzgünüz, yetkili başvurunuz **kabul edilmedi.**').catch(() => {});
            }
        }

        await interaction.update({ embeds: [yeniEmbed], components: [] });
    }

    // 4. Etkinliğe Katıl Butonu
    if (interaction.isButton() && interaction.customId === 'etkinlige_katil') {
        if (etkinlikKatilanlar.has(interaction.user.id)) {
            return interaction.reply({ content: '⚠️ Zaten bu etkinliğe katıldın!', ephemeral: true });
        }
        etkinlikKatilanlar.add(interaction.user.id);
        return interaction.reply({ content: `🎉 Etkinliğe başarıyla katıldın! Toplam katılımcı: **${etkinlikKatilanlar.size}** kişi. Şansın bol olsun!`, ephemeral: true });
    }
});

client.on('messageCreate', async message => {
    if (message.author.bot) return;

    const hamMesaj = message.content.trim();
    const mesajIcerik = hamMesaj.toLowerCase();

    // --- ÖZEL MESAJ (DM) KONTROLÜ ---
    if (!message.guild) {
        return message.reply('Selam! Özel mesajını aldım ama komutlar ve oyunlar için sunucuya gelmelisin! 🚀');
    }

    // --- 🛌 AFK KONTROL SİSTEMİ ---
    if (afkKullanicilar.has(message.author.id)) {
        afkKullanicilar.delete(message.author.id);
        message.reply(`👋 Hoş geldin **${message.author.username}**, AFK modundan çıktın!`).catch(() => {});
    }

    message.mentions.users.forEach(user => {
        if (afkKullanicilar.has(user.id)) {
            const afkBilgi = afkKullanicilar.get(user.id);
            message.channel.send(`💤 Etiketlediğin kullanıcı (**${user.username}**) şu an AFK!\n📌 **Sebep:** ${afkBilgi.sebep}`);
        }
    });

    // --- 🤖 TÜRKÇE OTOMATİK SOHBET ---
    if (mesajIcerik.includes('astra') || message.mentions.has(client.user)) {
        if (mesajIcerik.includes('nasılsın') || mesajIcerik.includes('nasilsin') || mesajIcerik.includes('iyi misin')) {
            return message.reply('Çok iyiyim, teşekkür ederim! Sen nasılsın, nasıl gidiyor? 🚀');
        } 
        else if (mesajIcerik.includes('ne yapıyorsun') || mesajIcerik.includes('ne yapiyorsun') || mesajIcerik.includes('ne ediyorsun')) {
            return message.reply('Seninle sohbet ediyorum ve sunucuyu koruyorum! 💻✨');
        }
        else if (mesajIcerik.includes('harikasın') || mesajIcerik.includes('kralsın') || mesajIcerik.includes('süpersin')) {
            return message.reply('Çok teşekkür ederim! Elimden gelenin en iyisini yapıyorum. 😎');
        }
        else {
            return message.reply('Evet, buradayım! Sana nasıl yardımcı olabilirim? Bütün komutlar için `a!yardim` yazabilirsin. 🎯');
        }
    }

    // --- SPAM VE REKLAM KORUMASI ---
    const yasakliVarMi = yasakliKelimeler.some(kelime => mesajIcerik.includes(kelime));
    if (yasakliVarMi && !message.member.permissions.has('Administrator')) {
        message.delete();
        return message.channel.send(`${message.author}, bu sunucuda link, reklam veya spam yapmak yasaktır! ⚠️`);
    }

    // --- KOMUTSUZ SELAMLAMA ---
    if (mesajIcerik === 'sa' || mesajIcerik === 'sa sa' || mesajIcerik === 'selamün aleyküm' || mesajIcerik === 'selam') {
        return message.reply('Aleykümselam, hoş geldin! 🚀 Nasılsın?');
    }

    // --- 📢 a!duyuru SİSTEMİ (HEM KANALA, HEM HERKESİN DM-İNƏ GÖNDƏRİR) ---
    if (mesajIcerik.startsWith('a!duyuru') || mesajIcerik.startsWith('a!elan')) {
        if (!message.member.permissions.has('Administrator') && !message.member.roles.cache.some(r => r.name === 'Yetkili' || r.name === 'Moderatör')) {
            return message.reply('❌ Bu komutu kullanmak için **Yönetici** veya **Yetkili** olmalısın!');
        }

        const duyuruMetni = message.content.split(' ').slice(1).join(' ');
        if (!duyuruMetni) {
            return message.reply('⚠️ Lütfen duyuru metnini yaz! Örn: `a!duyuru Yarın saat 20:00\'de etkinlik var!`');
        }

        message.delete().catch(() => {});

        const duyuruEmbed = new EmbedBuilder()
            .setColor('#00ffcc')
            .setTitle('📢 Sunucu Duyurusu')
            .setDescription(duyuruMetni)
            .addFields(
                { name: '👑 Duyuruyu Yapan', value: `${message.author}`, inline: false },
                { name: '🏰 Sunucu', value: `${message.guild.name}`, inline: false }
            )
            .setFooter({ text: 'Astra Bot • Özel Duyuru Sistemi' })
            .setTimestamp();

        // 1. Önce komutun yazıldığı kanala elanı atır
        await message.channel.send({ content: '@everyone 🔔 **Yeni Duyuru Var!**', embeds: [duyuruEmbed] });

        // 2. Sunucudakı bütün üzvlərin keşini yeniləyib hər birinin DM-inə elanı göndərir
        await message.guild.members.fetch();
        let gonderilenSayisi = 0;

        message.guild.members.cache.forEach(async member => {
            if (!member.user.bot) {
                try {
                    await member.send({ content: `🔔 **${message.guild.name}** sunucusundan yeni bir duyuru var!`, embeds: [duyuruEmbed] });
                    gonderilenSayisi++;
                } catch (err) {
                    // İstifadəçinin DM-i bağlıdırsa səhv verməsin deyə boş buraxırıq
                }
            }
        });

        // Yetkiliyə məlumat verir
        const bilgiMesaji = await message.channel.send(`✅ Duyuru başarıyla kanala atıldı ve **${gonderilenSayisi}** kişinin özel mesajına (DM) gönderildi!`);
        setTimeout(() => bilgiMesaji.delete().catch(() => {}), 5000);
        return;
    }

    // --- 🛌 a!afk SİSTEMİ ---
    if (mesajIcerik.startsWith('a!afk')) {
        const sebep = message.content.split(' ').slice(1).join(' ') || 'Sebep belirtilmemiş';
        afkKullanicilar.set(message.author.id, { sebep: sebep });
        return message.reply(`✅ Başarıyla AFK moduna geçtin!\n📌 **Sebep:** ${sebep}`);
    }

    // --- 🎉 a!etkilikbaslat SİSTEMİ ---
    if (mesajIcerik.startsWith('a!etkilikbaslat')) {
        if (!message.member.permissions.has('Administrator')) {
            return message.reply('❌ Bu komutu kullanmak için **Yönetici** yetkin olmalı!');
        }

        const args = message.content.split(' ').slice(1);
        const sure = args[0]; 
        const etkinlikSebebi = args.slice(1).join(' '); 

        if (!sure || !etkinlikSebebi) {
            return message.reply('⚠️ Eksik kullanım! Doğru format: `a!etkilikbaslat [süre] [sebep]`\nÖrn: `a!etkilikbaslat 1d Ödüllü Çekiliş`');
        }

        etkinlikKatilanlar.clear();

        const etkinlikEmbed = new EmbedBuilder()
            .setColor('#9333ea')
            .setTitle('🎉 Sunucu Etkinliği Başlatıldı!')
            .setDescription(`Hey herkes! Yeni bir etkinlik başladı. Katılmak için aşağıdaki butona tıklayın! 🚀`)
            .addFields(
                { name: '⏱️ **Süre / Zaman**', value: `⏳ ${sure}`, inline: true },
                { name: '👥 **Katılımcı Sayısı**', value: `0 kişi`, inline: true },
                { name: '👑 **Başlatan**', value: `${message.author}`, inline: false },
                { name: '📌 **Etkinlik Konusu / Sebep**', value: etkinlikSebebi, inline: false }
            )
            .setFooter({ text: 'Astra Bot • Etkinlik Sistemi' })
            .setTimestamp();

        const katilRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('etkinlige_katil')
                .setLabel('Etkinliğe Katıl')
                .setStyle(ButtonStyle.Success)
                .setEmoji('🎉')
        );

        return message.channel.send({ content: '@everyone 🔔 **Yeni Etkinlik Var!**', embeds: [etkinlikEmbed], components: [katilRow] });
    }

    // --- 📋 a!etkinlikliste SİSTEMİ ---
    if (mesajIcerik === 'a!etkinlikliste') {
        if (etkinlikKatilanlar.size === 0) {
            return message.reply('📭 Şu an etkinliğe katılan kimse yok.');
        }

        const liste = Array.from(etkinlikKatilanlar).map(id => `<@${id}>`).join(', ');
        const listeEmbed = new EmbedBuilder()
            .setColor('#00ffcc')
            .setTitle(`🎉 Etkinliğe Katılanlar (${etkinlikKatilanlar.size} Kişi)`)
            .setDescription(liste)
            .setTimestamp();

        return message.reply({ embeds: [listeEmbed] });
    }

    // --- 📜 EMBED a!yardim MENÜSÜ ---
    if (mesajIcerik === 'a!yardim' || mesajIcerik === 'a!help') {
        const yardimEmbed = new EmbedBuilder()
            .setColor('#3b82f6')
            .setTitle('📜 Astra Bot - Komut Listesi')
            .addFields(
                { 
                    name: '📢 **Duyuru Sistemi**', 
                    value: '`a!duyuru [mesaj]` → Kanala ve herkesin DM-ine duyuru atar', 
                    inline: false 
                },
                { 
                    name: '🎵 **Müzik Komutları**', 
                    value: '`a!oynat [şarkı adı]` → Ses kanalında şarkı çalar\n`a!dur` → Müziği durdurur', 
                    inline: false 
                },
                { 
                    name: '🎮 **Eğlence & Oyun Komutları**', 
                    value: '`a!duello @kullanici` → Düello oyunu\n`a!kelime-yarisi` → Hızlı yazma yarışması\n`a!8ball [soru]` → Sihirli küre\n`a!avatar` → Profil resmi\n`a!hakkinda` → Bot hakkında bilgi', 
                    inline: false 
                },
                { 
                    name: '🎉 **Etkinlik Sistemi**', 
                    value: '`a!etkilikbaslat [süre] [sebep]` → Süreli etkinlik başlatır\n`a!etkinlikliste` → Katılanların listesini gösterir', 
                    inline: false 
                },
                { 
                    name: '🛌 **AFK Sistemi**', 
                    value: '`a!afk [sebep]` → AFK moduna geçmeni sağlar', 
                    inline: false 
                },
                { 
                    name: '📌 **Yetkili Sistemi**', 
                    value: '`a!basvuru` → Yetkili başvuru paneli gönderir[cite: 2]', 
                    inline: false 
                },
                { 
                    name: '🛡️ **Moderatör Komutları**', 
                    value: '`a!ban @kullanici` → Banlar\n`a!sil [sayı]` → Mesaj siler', 
                    inline: false 
                },
                { 
                    name: 'ℹ️ **Bilgi Komutları**', 
                    value: '`a!sunucu` → Sunucu bilgileri', 
                    inline: false 
                }
            )
            .setFooter({ text: `Astra Bot • Yardım Menüsü` })
            .setTimestamp();

        return message.reply({ embeds: [yardimEmbed] });
    }

    // --- 📌 a!basvuru KOMUTU ---
    if (mesajIcerik === 'a!basvuru') {
        if (!message.member.permissions.has('Administrator')) {
            return message.reply('❌ Bu paneli oluşturmak için **Yönetici** yetkin olmalı!');
        }

        const basvuruEmbed = new EmbedBuilder()
            .setColor('#3b82f6')
            .setTitle('📌 Yetkili Başvurusu')
            .setDescription('Sunucumuzda yetkili olmak için aşağıdaki butona tıklayarak başvuru formunu doldurabilirsiniz.')
            .setFooter({ text: 'Astra Bot • Başvuru Sistemi' });

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('basvuru_ac')
                .setLabel('Başvuru Yap')
                .setStyle(ButtonStyle.Primary)
                .setEmoji('📝')
        );

        return message.channel.send({ embeds: [basvuruEmbed], components: [row] });
    }

    // --- ℹ️ a!hakkinda / a!yaz / a!bilgi ---
    if (mesajIcerik === 'a!hakkinda' || mesajIcerik === 'a!yaz' || mesajIcerik === 'a!bilgi') {
        const hakkindaEmbed = new EmbedBuilder()
            .setColor('#00ffcc')
            .setTitle('🤖 Astra Bot Hakkında & Özellikleri')
            .setDescription('Selam! Ben **Astra**, sunucunu eğlenceli ve güvenli tutmak için tasarlanmış özel bir botuyum.')
            .addFields(
                { name: '📢 **Duyuru Sistemi**', value: 'Kanala ve herkesin DM-inə gizli/açıq elan göndərmə (`a!duyuru`).', inline: false },
                { name: '🎵 **Müzik Sistemi**', value: 'Ses kanallarında şarkı açabilir ve yönetebilirsin (`a!oynat`, `a!dur`).', inline: false },
                { name: '🎮 **Eğlence ve Oyunlar**', value: 'Düello oyunu (`a!duello`), hızlı kelime yarışması (`a!kelime-yarisi`), sihirli küre (`a!8ball`) ve profil resmi (`a!avatar`).', inline: false },
                { name: '🎉 **Etkinlik Sistemi**', value: 'Süreli etkinlik başlatma (`a!etkilikbaslat 1d Sebep`) ve katılımcı takibi.', inline: false },
                { name: '🛌 **AFK Sistemi**', value: 'Sebepli AFK modu (`a!afk [sebep]`).', inline: false },
                { name: '📌 **Yetkili Sistemi**', value: 'Butonlu form sistemi ile kolay yetkili başvurusu (`a!basvuru`)[cite: 2].', inline: false },
                { name: '🛡️ **Moderatörlük**', value: 'Spam/reklam koruması, log sistemi, mesaj silme (`a!sil`) ve banlama (`a!ban`).', inline: false },
                { name: '🤖 **Akıllı Sohbet**', value: 'Bana adımla seslendiğinde veya etiketlediğinde seninle sohbet edebilirim!', inline: false }
            )
            .setFooter({ text: 'Astra Bot • Tüm hakları saklıdır.' })
            .setTimestamp();

        return message.reply({ embeds: [hakkindaEmbed] });
    }

    // --- 🎵 MÜZİK KOMUTLARI ---
    if (mesajIcerik.startsWith('a!oynat') || mesajIcerik.startsWith('a!play')) {
        const voiceChannel = message.member.voice.channel;
        if (!voiceChannel) {
            return message.reply('⚠️ Müzik dinlemek için önce bir ses kanalına katılmalısın!');
        }

        const args = message.content.split(' ').slice(1).join(' ');
        if (!args) {
            return message.reply('⚠️ Lütfen bir şarkı adı gir! Örn: `a!oynat Faded`');
        }

        try {
            message.channel.send(`🔍 **"${args}"** aranıyor...`);
            const yt_info = await play.search(args, { limit: 1 });
            if (!yt_info || yt_info.length === 0) {
                return message.reply('❌ Şarkı bulunamadı!');
            }

            const stream = await play.stream(yt_info[0].url);
            const resource = createAudioResource(stream.stream, { inputType: stream.type });

            const connection = joinVoiceChannel({
                channelId: voiceChannel.id,
                guildId: message.guild.id,
                adapterCreator: message.guild.voiceAdapterCreator,
            });

            player.play(resource);
            connection.subscribe(player);

            return message.channel.send(`🎶 Şimdi Çalıyor: **${yt_info[0].title}** 🚀`);
        } catch (err) {
            console.error(err);
            return message.reply('❌ Müzik çalınırken bir hata oluştu (YouTube kısıtlaması olabilir).');
        }
    }

    if (mesajIcerik === 'a!dur' || mesajIcerik === 'a!stop') {
        const connection = getVoiceConnection(message.guild.id);
        if (connection) {
            player.stop();
            connection.destroy();
            return message.reply('⏹️ Müzik durduruldu ve ses kanalından çıkıldı.');
        } else {
            return message.reply('⚠️ Bot zaten bir ses kanalında değil!');
        }
    }

    // --- 🎯 a!kelime-yarisi ---
    if (mesajIcerik === 'a!kelime-yarisi') {
        const kelimeler = ['minecraft', 'astrabot', 'developer', 'discord', 'oyun', 'turkiye', 'yazilim'];
        const rastgeleKelime = kelimeler[Math.floor(Math.random() * kelimeler.length)];

        message.channel.send(`⏱️ **Hızlı Yazma Yarışması Başladı!** Aşağıdaki kelimeyi **ilk yazan** kazanır:\n👉 **\`${rastgeleKelime}\`**`);

        const filter = m => m.content.toLowerCase() === rastgeleKelime && !m.author.bot;
        const collector = message.channel.createMessageCollector({ filter, time: 15000, max: 1 });

        collector.on('collect', m => {
            message.channel.send(`🎉 **TEBRİKLER!** ${m.author} kelimeyi en hızlı yazarak kazandı! 🏆`);
        });

        collector.on('end', collected => {
            if (collected.size === 0) {
                message.channel.send('⏳ Süre doldu! Kimse zamanında yazamadı.');
            }
        });
    }

    // --- 🖼️ a!avatar ---
    if (mesajIcerik.startsWith('a!avatar')) {
        const member = message.mentions.users.first() || message.author;
        const avatarEmbed = new EmbedBuilder()
            .setColor('#00ffff')
            .setTitle(`🖼️ ${member.username} - Profil Resmi`)
            .setImage(member.displayAvatarURL({ dynamic: true, size: 1024 }))
            .setFooter({ text: 'Astra Bot System' });

        return message.reply({ embeds: [avatarEmbed] });
    }

    // --- 🔮 a!8ball ---
    if (mesajIcerik.startsWith('a!8ball')) {
        const soru = message.content.split(' ').slice(1).join(' ');
        if (!soru) return message.reply('⚠️ Lütfen sihirli küreye bir soru sor! Örn: `a!8ball bugün şanslı mıyım?`');

        const cevaplar = ['Evet, kesinlikle! ✨', 'Buna güvenebilirsin. 👍', 'Şüphesiz evet! 🎯', 'Pek emin değilim, tekrar sor. 🤔', 'Hayır, hiç sanmıyorum. ❌'];
        const rastgeleCevap = cevaplar[Math.floor(Math.random() * cevaplar.length)];

        return message.reply(`🔮 **Soru:** ${soru}\n💬 **Cevap:** ${rastgeleCevap}`);
    }

    // --- 📊 a!sunucu ---
    if (mesajIcerik === 'a!sunucu' || mesajIcerik === 'a!durum') {
        const guild = message.guild;
        const owner = await guild.fetchOwner();

        const sunucuEmbed = new EmbedBuilder()
            .setColor('#9333ea')
            .setTitle(`📊 ${guild.name} - Sunucu Bilgileri`)
            .setThumbnail(guild.iconURL({ dynamic: true }))
            .addFields(
                { name: '👑 **Sunucu Sahibi**', value: `${owner.user.tag}`, inline: true },
                { name: '👥 **Üyeler**', value: `${guild.memberCount} kişi`, inline: true },
                { name: '📶 **Ping**', value: `${client.ws.ping}ms`, inline: true }
            )
            .setFooter({ text: 'Astra Bot System' })
            .setTimestamp();

        return message.reply({ embeds: [sunucuEmbed] });
    }

    // --- 🧹 a!sil ---
    if (mesajIcerik.startsWith('a!sil')) {
        if (!message.member.permissions.has('ManageMessages')) {
            return message.reply('❌ Bu komutu kullanmak için **Mesajları Yönet** yetkin olmalı!');
        }
        const args = message.content.split(' ');
        const miktar = parseInt(args[1]);
        if (!miktar || isNaN(miktar) || miktar < 1 || miktar > 100) {
            return message.reply('⚠️ Lütfen 1 ile 100 arasında bir sayı gir! Örn: `a!sil 10`');
        }

        message.channel.bulkDelete(miktar, true)
            .then(silinen => {
                message.channel.send(`🧹 **${silinen.size}** adet mesaj silindi!`).then(m => setTimeout(() => m.delete(), 3000));
            })
            .catch(err => message.reply('❌ Mesajlar silinirken bir hata oluştu.'));
    }

    // --- 🔨 a!ban ---
    if (mesajIcerik.startsWith('a!ban')) {
        if (!message.member.permissions.has('BanMembers')) {
            return message.reply('❌ Yetkin yetersiz!');
        }
        const member = message.mentions.members.first();
        if (!member) return message.reply('⚠️ Banlanacak kişiyi etiketle! Örn: `a!ban @kullanici`');
        
        member.ban()
            .then(() => message.reply(`✅ **${member.user.tag}** sunucudan banlandı!`))
            .catch(err => message.reply('❌ Kullanıcı banlanamadı.'));
    }

    // --- ⚔️ a!duello ---
    if (mesajIcerik.startsWith('a!duello')) {
        const rakip = message.mentions.members.first();
        if (!rakip) return message.reply('⚠️ Rakibini etiketle! `a!duello @kullanici`');
        if (rakip.id === message.author.id) return message.reply('❌ Kendinle düello edemezsin!');
        if (rakip.user.bot) return message.reply('🤖 Botlarla düello edemezsin!');

        duellolar.set(message.channel.id, {
            p1: message.author,
            p2: rakip.user,
            p1Can: 100,
            p2Can: 100,
            sira: message.author.id
        });

        return message.channel.send(`⚔️ **${message.author.username}**, **${rakip.user.username}** ile düelloya başladı!\n👉 Sıra: **${message.author.username}**! (\`a!vurdu\`, \`a!savun\`, \`a!kritik\`)`);
    }

    if (['a!vurdu', 'a!savun', 'a!kritik'].includes(mesajIcerik)) {
        const oyun = duellolar.get(message.channel.id);
        if (!oyun) return;
        if (message.author.id !== oyun.sira) return message.reply('⏳ Sıra sende değil!');

        const saldiran = message.author.id === oyun.p1.id ? oyun.p1 : oyun.p2;
        const hedef = message.author.id === oyun.p1.id ? oyun.p2 : oyun.p1;
        let hasar = Math.floor(Math.random() * 20) + 5;

        if (saldiran.id === oyun.p1.id) oyun.p2Can -= hasar;
        else oyun.p1Can -= hasar;

        if (oyun.p1Can <= 0 || oyun.p2Can <= 0) {
            const kazanan = oyun.p1Can > 0 ? oyun.p1 : oyun.p2;
            duellolar.delete(message.channel.id);
            return message.channel.send(`🎉 **KAZANAN:** **${kazanan.username}** düelloyu kazandı! 🏆`);
        }

        oyun.sira = hedef.id;
        return message.channel.send(`💥 **${saldiran.username}** saldırdı (${hasar} hasar)!\n❤️ ${oyun.p1.username}: ${Math.max(0, oyun.p1Can)} HP | ❤️ ${oyun.p2.username}: ${Math.max(0, oyun.p2Can)} HP\n👉 Sıra: **${hedef.username}**!`);
    }
});

// Botun Tokeni
client.login('MTU2NTY4OTE5NTUzODY4MTkyNg.GQ_TvR.lnTOMa_-jGPmNwH3gXRxWqcBqCMjmVMgsFXjwo');
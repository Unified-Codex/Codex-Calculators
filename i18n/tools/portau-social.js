(() => {
  'use strict';
  const keys="title list loading disclosure username friendName format claim request invites expires join dismiss incoming accept decline block friends empty invite remove outgoing cancel blocked unblock record wins losses draws points bestScore streak bestStreak erase warning confirm taken missing invalid limit unavailable expired".split(' ');
  const rows={
    en:[
      "Friends & record|Refresh|Updating…|Optional. Friends see this public name in Portau and when you send them a setup or filter. Players who know your exact username can send you a friend request. Only friends can invite you. Your scores and streaks from friend matches are saved privately.|Username|Friend’s username|Use 3–20 letters (A–Z), numbers or underscores. Names ignore capitalization.|Choose username|Send request",
      "Match invites|Invites appear here automatically and expire after 30 minutes.|Join match|Dismiss|Friend requests|Accept|Decline|Block|Friends|Send a request below to add your first friend.|Play|Remove|Sent requests|Cancel|Blocked players|Unblock",
      "Your friend matches|Wins|Losses|Draws|Total points|Best score|Win streak|Best streak",
      "Erase Portau profile|Permanently erase your Unified Tools username, friends, requests, invites, blocks and match record? Your Unified Tools account will stay active.|Erase permanently",
      "Username already taken.|Player or request unavailable. Refresh and check the username.|Enter 3–20 letters (A–Z), numbers or underscores.|Limit reached. Check your list or try again later.|Friends are unavailable. Refresh to try again.|Invite expired. Ask your friend for a new one."
    ],
    es:[
      "Amigos y resultados|Actualizar|Actualizando…|Opcional. Tus amigos ven este nombre público en Portau y cuando les envías una configuración o un filtro. Quienes conozcan tu nombre de usuario exacto pueden enviarte una solicitud de amistad. Solo tus amigos pueden invitarte. Los puntos y las rachas de tus partidas con amigos se guardan de forma privada.|Nombre de usuario|Nombre de tu amigo|Usa entre 3 y 20 letras (A–Z), números o guiones bajos. No se distingue entre mayúsculas y minúsculas.|Elegir nombre|Enviar solicitud",
      "Invitaciones a partidas|Las invitaciones aparecen automáticamente y caducan a los 30 minutos.|Unirse|Descartar|Solicitudes de amistad|Aceptar|Rechazar|Bloquear|Amigos|Envía una solicitud abajo para añadir a tu primer amigo.|Jugar|Eliminar|Solicitudes enviadas|Cancelar|Jugadores bloqueados|Desbloquear",
      "Tus partidas con amigos|Victorias|Derrotas|Empates|Puntos totales|Mejor puntuación|Racha de victorias|Mejor racha",
      "Borrar perfil de Portau|¿Quieres borrar de forma permanente tu nombre de Unified Tools, amigos, solicitudes, invitaciones, bloqueos y resultados? Tu cuenta de Unified Tools seguirá activa.|Borrar definitivamente",
      "Nombre de usuario en uso.|Jugador o solicitud no disponible. Actualiza y comprueba el nombre.|Introduce entre 3 y 20 letras (A–Z), números o guiones bajos.|Límite alcanzado. Revisa tu lista o inténtalo más tarde.|Amigos no disponibles. Actualiza para volver a intentarlo.|La invitación ha caducado. Pide otra a tu amigo."
    ],
    pt:[
      "Amigos e resultados|Atualizar|Atualizando…|Opcional. Seus amigos veem este nome público no Portau e quando você envia uma configuração ou um filtro para eles. Quem souber seu nome de usuário exato pode enviar um pedido de amizade. Só amigos podem convidar você. Seus pontos e sequências de partidas com amigos ficam salvos em privado.|Nome de usuário|Nome de usuário do amigo|Use de 3 a 20 letras (A–Z), números ou sublinhados. Maiúsculas e minúsculas são equivalentes.|Escolher nome|Enviar solicitação",
      "Convites para partidas|Os convites aparecem aqui automaticamente e expiram em 30 minutos.|Entrar|Dispensar|Solicitações de amizade|Aceitar|Recusar|Bloquear|Amigos|Envie uma solicitação abaixo para adicionar seu primeiro amigo.|Jogar|Remover|Solicitações enviadas|Cancelar|Jogadores bloqueados|Desbloquear",
      "Suas partidas com amigos|Vitórias|Derrotas|Empates|Pontos totais|Melhor pontuação|Vitórias seguidas|Melhor sequência",
      "Apagar perfil do Portau|Apagar permanentemente seu nome do Unified Tools, amigos, solicitações, convites, bloqueios e resultados? Sua conta do Unified Tools continuará ativa.|Apagar permanentemente",
      "Nome de usuário em uso.|Jogador ou solicitação indisponível. Atualize e confira o nome.|Digite de 3 a 20 letras (A–Z), números ou sublinhados.|Limite atingido. Confira sua lista ou tente mais tarde.|Amigos indisponíveis. Atualize para tentar de novo.|O convite expirou. Peça outro ao seu amigo."
    ],
    fr:[
      "Amis et résultats|Actualiser|Mise à jour…|Facultatif. Vos amis voient ce nom public dans Portau et lorsque vous leur envoyez une configuration ou un filtre. Les joueurs qui connaissent votre nom d’utilisateur exact peuvent vous envoyer une demande d’amitié. Seuls vos amis peuvent vous inviter. Vos scores et séries entre amis restent privés.|Nom d’utilisateur|Pseudo de votre ami|Utilisez 3 à 20 lettres (A–Z), chiffres ou traits de soulignement. La casse est ignorée.|Choisir ce pseudo|Envoyer la demande",
      "Invitations à jouer|Les invitations s’affichent automatiquement et expirent après 30 minutes.|Rejoindre|Ignorer|Demandes d’amitié|Accepter|Refuser|Bloquer|Amis|Envoyez une demande ci-dessous pour ajouter votre premier ami.|Jouer|Retirer|Demandes envoyées|Annuler|Joueurs bloqués|Débloquer",
      "Vos parties entre amis|Victoires|Défaites|Nuls|Total des points|Meilleur score|Victoires de suite|Meilleure série",
      "Supprimer le profil Portau|Supprimer définitivement votre pseudo Unified Tools, vos amis, demandes, invitations, blocages et résultats ? Votre compte Unified Tools restera actif.|Supprimer définitivement",
      "Ce pseudo est déjà pris.|Joueur ou demande indisponible. Actualisez et vérifiez le pseudo.|Saisissez 3 à 20 lettres (A–Z), chiffres ou traits de soulignement.|Limite atteinte. Vérifiez votre liste ou réessayez plus tard.|Amis indisponibles. Actualisez pour réessayer.|Invitation expirée. Demandez-en une autre à votre ami."
    ],
    de:[
      "Freunde und Bilanz|Aktualisieren|Wird aktualisiert…|Optional. Deine Freunde sehen diesen öffentlichen Namen in Portau und wenn du ihnen eine Konfiguration oder einen Filter sendest. Wer ihn genau kennt, kann dir eine Anfrage senden. Nur Freunde können dich einladen. Punkte und Siegesserien aus Freundschaftsspielen werden privat gespeichert.|Benutzername|Benutzername des Freundes|3–20 Buchstaben (A–Z), Zahlen oder Unterstriche. Groß- und Kleinschreibung wird ignoriert.|Namen wählen|Anfrage senden",
      "Spieleinladungen|Einladungen erscheinen hier automatisch und verfallen nach 30 Minuten.|Beitreten|Verwerfen|Freundschaftsanfragen|Annehmen|Ablehnen|Blockieren|Freunde|Sende unten eine Anfrage, um deinen ersten Freund hinzuzufügen.|Spielen|Entfernen|Gesendete Anfragen|Abbrechen|Blockierte Spieler|Freigeben",
      "Deine Freundschaftsspiele|Siege|Niederlagen|Unentschieden|Punkte gesamt|Höchstpunktzahl|Siegesserie|Beste Serie",
      "Portau-Profil löschen|Unified Tools-Namen, Freunde, Anfragen, Einladungen, Blockierungen und Bilanz endgültig löschen? Dein Unified Tools-Konto bleibt aktiv.|Endgültig löschen",
      "Benutzername vergeben.|Spieler oder Anfrage nicht verfügbar. Aktualisiere die Liste und prüfe den Namen.|Gib 3–20 Buchstaben (A–Z), Zahlen oder Unterstriche ein.|Limit erreicht. Prüfe deine Liste oder versuche es später erneut.|Freunde nicht verfügbar. Aktualisiere die Liste, um es erneut zu versuchen.|Einladung abgelaufen. Bitte deinen Freund um eine neue."
    ],
    it:[
      "Amici e risultati|Aggiorna|Aggiornamento…|Facoltativo. I tuoi amici vedono questo nome pubblico in Portau e quando invii loro una configurazione o un filtro. Chi conosce il tuo nome utente esatto può inviarti una richiesta di amicizia. Solo gli amici possono invitarti. I punteggi e le serie delle partite tra amici vengono salvati in privato.|Nome utente|Nome utente dell’amico|Usa da 3 a 20 lettere (A–Z), numeri o trattini bassi. Maiuscole e minuscole sono equivalenti.|Scegli nome|Invia richiesta",
      "Inviti a giocare|Gli inviti appaiono qui automaticamente e scadono dopo 30 minuti.|Partecipa|Ignora|Richieste di amicizia|Accetta|Rifiuta|Blocca|Amici|Invia una richiesta qui sotto per aggiungere il tuo primo amico.|Gioca|Rimuovi|Richieste inviate|Annulla|Giocatori bloccati|Sblocca",
      "Le tue partite tra amici|Vittorie|Sconfitte|Pareggi|Punti totali|Miglior punteggio|Vittorie di fila|Miglior serie",
      "Elimina profilo Portau|Eliminare definitivamente nome Unified Tools, amici, richieste, inviti, blocchi e risultati? Il tuo account Unified Tools resterà attivo.|Elimina definitivamente",
      "Nome utente già in uso.|Giocatore o richiesta non disponibile. Aggiorna e controlla il nome.|Inserisci da 3 a 20 lettere (A–Z), numeri o trattini bassi.|Limite raggiunto. Controlla la lista o riprova più tardi.|Amici non disponibili. Aggiorna per riprovare.|Invito scaduto. Chiedine un altro al tuo amico."
    ],
    ru:[
      "Друзья и статистика|Обновить|Обновление…|Необязательно. Друзья видят это общедоступное имя в Portau и когда вы отправляете им настройки или фильтр. Игроки, которые знают ваше точное имя пользователя, могут отправить вам заявку в друзья. Приглашать в игру могут только друзья. Очки и серии побед в играх с друзьями сохраняются и видны только вам.|Имя пользователя|Имя друга|От 3 до 20 латинских букв (A–Z), цифр или подчёркиваний. Регистр не учитывается.|Выбрать имя|Отправить заявку",
      "Приглашения в игру|Приглашения появляются автоматически и действуют 30 минут.|Войти в игру|Отклонить|Заявки в друзья|Принять|Отклонить|Заблокировать|Друзья|Отправьте заявку ниже, чтобы добавить первого друга.|Играть|Удалить|Отправленные заявки|Отменить|Заблокированные игроки|Разблокировать",
      "Ваши игры с друзьями|Победы|Поражения|Ничьи|Всего очков|Рекорд|Побед подряд|Лучшая серия",
      "Удалить профиль Portau|Удалить навсегда имя в Unified Tools, друзей, заявки, приглашения, блокировки и статистику? Ваша учётная запись Unified Tools останется активной.|Удалить навсегда",
      "Это имя уже занято.|Игрок или заявка недоступны. Обновите список и проверьте имя.|Введите от 3 до 20 латинских букв (A–Z), цифр или подчёркиваний.|Достигнут лимит. Проверьте список или повторите позже.|Друзья недоступны. Обновите список, чтобы повторить попытку.|Срок приглашения истёк. Попросите друга прислать новое."
    ],
    pl:[
      "Znajomi i wyniki|Odśwież|Aktualizowanie…|Opcjonalnie. Znajomi widzą tę publiczną nazwę w Portau i gdy wysyłasz im konfigurację lub filtr. Gracze, którzy znają jej dokładne brzmienie, mogą wysyłać prośby. Tylko znajomi mogą zapraszać Cię do gry. Wyniki i serie wygranych ze znajomymi zapisujemy prywatnie.|Nazwa użytkownika|Nazwa znajomego|Użyj 3–20 liter (A–Z), cyfr lub podkreśleń. Wielkość liter nie ma znaczenia.|Wybierz nazwę|Wyślij prośbę",
      "Zaproszenia do gry|Zaproszenia pojawiają się automatycznie i wygasają po 30 minutach.|Dołącz|Odrzuć|Prośby o dodanie do znajomych|Przyjmij|Odrzuć|Zablokuj|Znajomi|Wyślij prośbę poniżej, aby dodać pierwszego znajomego.|Graj|Usuń|Wysłane prośby|Anuluj|Zablokowani gracze|Odblokuj",
      "Twoje gry ze znajomymi|Wygrane|Przegrane|Remisy|Suma punktów|Najlepszy wynik|Seria wygranych|Najlepsza seria",
      "Usuń profil Portau|Trwale usunąć nazwę w Unified Tools, znajomych, prośby, zaproszenia, blokady i wyniki? Twoje konto Unified Tools pozostanie aktywne.|Usuń trwale",
      "Ta nazwa jest zajęta.|Gracz lub prośba niedostępne. Odśwież listę i sprawdź nazwę.|Wpisz 3–20 liter (A–Z), cyfr lub podkreśleń.|Osiągnięto limit. Sprawdź listę lub spróbuj później.|Znajomi są niedostępni. Odśwież, aby spróbować ponownie.|Zaproszenie wygasło. Poproś znajomego o nowe."
    ],
    zh:[
      "好友与战绩|刷新|更新中…|可选。好友会在 Portau 中以及收到你发送的配置或筛选条件时看到此公开名称。 知道你完整用户名的玩家可以向你发送好友申请。 只有好友能邀请你对战。 好友对战的得分和连胜记录将会保存，仅你可见。|用户名|好友用户名|使用 3–20 个英文字母、数字或下划线，不区分大小写。|设置用户名|发送申请",
      "对战邀请|邀请会自动显示在这里，30 分钟后失效。|加入对战|忽略|好友申请|接受|拒绝|屏蔽|好友|在下方发送申请，添加第一位好友。|对战|移除|已发送的申请|取消|已屏蔽玩家|解除屏蔽",
      "我的好友对战|胜|负|平|总分|最高分|当前连胜|最高连胜",
      "删除 Portau 个人资料|确定要永久删除你的 Unified Tools 用户名、好友、申请、邀请、屏蔽名单和战绩吗？你的 Unified Tools 账号会保留。|永久删除",
      "该用户名已被使用。|玩家或申请不可用。请刷新并检查用户名。|请输入 3–20 个英文字母、数字或下划线。|已达到上限。请检查列表或稍后重试。|好友功能暂不可用。请刷新重试。|邀请已失效。请好友重新邀请你。"
    ],
    ja:[
      "フレンドと戦績|更新|更新中…|任意です。フレンドには Portau で、また設定やフィルターを送ったときにこの公開名が表示されます。 正確な名前を知っているプレイヤーからフレンド申請が届きます。 対戦に招待できるのはフレンドのみです。 フレンド対戦の得点と連勝記録は非公開で保存されます。|ユーザー名|フレンドのユーザー名|半角英数字とアンダースコアで 3～20 文字。大文字と小文字は区別されません。|名前を設定|申請する",
      "対戦の招待|招待は自動的に表示され、30分で期限切れになります。|参加|辞退|フレンド申請|承認|拒否|ブロック|フレンド|下から申請を送って最初のフレンドを追加しましょう。|対戦|削除|送信済みの申請|キャンセル|ブロックしたプレイヤー|ブロック解除",
      "フレンド対戦の戦績|勝利|敗北|引き分け|合計得点|最高得点|現在の連勝|最高連勝",
      "Portau プロフィールを削除|Unified Tools のユーザー名、フレンド、申請、招待、ブロックリスト、戦績を完全に削除しますか？ Unified Tools アカウントは残ります。|完全に削除",
      "このユーザー名は使用中です。|プレイヤーまたは申請が見つかりません。更新して名前を確認してください。|半角英数字とアンダースコアで 3～20 文字入力してください。|上限に達しました。リストを確認するか、後でもう一度お試しください。|フレンド機能を利用できません。更新してもう一度お試しください。|招待の期限が切れました。フレンドに再招待を依頼してください。"
    ],
    ar:[
      "الأصدقاء والنتائج|تحديث|جارٍ التحديث…|اختياري. يرى أصدقاؤك هذا الاسم العام في Portau وعندما ترسل إليهم إعدادات أو فلاتر. يمكن لمن يعرف اسم المستخدم الخاص بك بدقة أن يرسل إليك طلب صداقة. يمكن لأصدقائك فقط دعوتك للعب. تُحفظ نقاطك وسلاسل انتصاراتك مع الأصدقاء بشكل خاص.|اسم المستخدم|اسم مستخدم الصديق|استخدم من 3 إلى 20 حرفًا لاتينيًا أو رقمًا أو شرطة سفلية. لا فرق بين الأحرف الكبيرة والصغيرة.|اختيار الاسم|إرسال طلب",
      "دعوات اللعب|تظهر الدعوات هنا تلقائيًا وتنتهي صلاحيتها بعد 30 دقيقة.|الانضمام|تجاهل|طلبات الصداقة|قبول|رفض|حظر|الأصدقاء|أرسل طلبًا أدناه لإضافة صديقك الأول.|اللعب|إزالة|الطلبات المرسلة|إلغاء|اللاعبون المحظورون|إلغاء الحظر",
      "مبارياتك مع الأصدقاء|الانتصارات|الخسائر|التعادلات|مجموع النقاط|أعلى نتيجة|انتصارات متتالية|أفضل سلسلة",
      "حذف ملف Portau|هل تريد حذف اسمك على Unified Tools وأصدقائك وطلباتك ودعواتك وقائمة الحظر ونتائجك في Unified Tools نهائيًا؟ سيبقى حساب Unified Tools نشطًا.|الحذف نهائيًا",
      "اسم المستخدم محجوز.|اللاعب أو الطلب غير متاح. حدّث القائمة وتحقق من الاسم.|أدخل من 3 إلى 20 حرفًا لاتينيًا أو رقمًا أو شرطة سفلية.|بلغت الحد الأقصى. تحقق من قائمتك أو حاول لاحقًا.|خدمة الأصدقاء غير متاحة. حدّث القائمة للمحاولة مجددًا.|انتهت صلاحية الدعوة. اطلب دعوة جديدة من صديقك."
    ]
  };
  window.portauSocialWords={};
  for(const [lang,labels] of Object.entries(rows)){
    const values=labels.join('|').split('|');
    window.portauSocialWords[lang]=Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
  }
})();

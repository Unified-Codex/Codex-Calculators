(() => {
  const keys='about rules solo create code join copy leave you opponent cpu mine theirs hint trade all again waiting rematchWait wants win lose draw timeout left reconnect connecting badCode missing full failed copied joker single round closed invalid menu checking unavailable retry leaveLobby viewResult manual'.split(' ');
  const rows={
  "en": "Play Portau solo or challenge a friend with a lobby code.|Rules|Play solo|Create lobby|Join code|Join lobby|Copy code|Leave game|You|Opponent|Computer|Your turn|Opponent’s turn|Drag a card to a highlighted slot, or select the card and then the slot.|Trade card (−1)|Discard hand|Rematch|Waiting for your opponent to join…|Waiting for a rematch…|Other player requested rematch|Win|Loss|Draw|Turn timed out.|Opponent left.|Reconnecting…|Connecting…|Enter the eight-character lobby code.|Lobby not found or expired.|Lobby is full.|Connection failed. Try again.|Code copied.|Joker|Solo|Round|This lobby is closed.|Move unavailable.|Return to menu|Checking online lobbies…|Online lobbies are unavailable. Solo is ready to play.|Retry connection|Leave Lobby|View result|Copy this code manually",
  "es": "Juega a Portau en solitario o reta a un amigo con un código de sala.|Reglas|Jugar en solitario|Crear sala|Código de sala|Unirse|Copiar código|Salir|Tú|Rival|Ordenador|Tu turno|Turno rival|Arrastra una carta a una casilla resaltada o elige la carta y luego la casilla.|Cambiar carta (−1)|Descartar mano|Revancha|Esperando al rival…|Esperando la revancha…|El otro jugador ha pedido la revancha|Victoria|Derrota|Empate|Se agotó el tiempo.|El rival se ha ido.|Reconectando…|Conectando…|Introduce el código de ocho caracteres.|Sala inexistente o caducada.|Sala llena.|Error de conexión. Inténtalo de nuevo.|Código copiado.|Comodín|En solitario|Ronda|La sala está cerrada.|Jugada no disponible.|Volver al menú|Comprobando las salas en línea…|Las salas en línea no están disponibles. Puedes jugar en solitario.|Reintentar conexión|Salir de la sala|Ver resultado|Copia este código manualmente",
  "pt": "Jogue Portau sozinho ou desafie um amigo com um código de sala.|Regras|Jogar solo|Criar sala|Código da sala|Entrar|Copiar código|Sair|Você|Adversário|Computador|Sua vez|Vez do adversário|Arraste uma carta para uma posição destacada ou selecione a carta e depois a posição.|Trocar carta (−1)|Descartar mão|Revanche|Aguardando adversário…|Aguardando revanche…|O outro jogador pediu uma revanche|Vitória|Derrota|Empate|O tempo acabou.|O adversário saiu.|Reconectando…|Conectando…|Digite o código de oito caracteres.|Sala inexistente ou expirada.|Sala cheia.|Falha na conexão. Tente novamente.|Código copiado.|Coringa|Solo|Rodada|Sala encerrada.|Jogada indisponível.|Voltar ao menu|Verificando as salas online…|As salas online estão indisponíveis. Você pode jogar solo.|Tentar reconectar|Sair da sala|Ver resultado|Copie este código manualmente",
  "fr": "Jouez au Portau en solo ou défiez un ami avec un code de salon.|Règles|Jouer en solo|Créer un salon|Code du salon|Rejoindre|Copier le code|Quitter|Vous|Adversaire|Ordinateur|À vous de jouer|Tour adverse|Faites glisser une carte sur une case en surbrillance ou sélectionnez la carte puis la case.|Échanger la carte (−1)|Défausser la main|Revanche|En attente de votre adversaire…|En attente de la revanche…|Votre adversaire demande une revanche|Victoire|Défaite|Égalité|Temps écoulé.|Votre adversaire a quitté le salon.|Reconnexion…|Connexion…|Saisissez le code de huit caractères.|Salon introuvable ou expiré.|Salon complet.|Échec de connexion. Réessayez.|Code copié.|Joker|Solo|Manche|Salon fermé.|Coup indisponible.|Retour au menu|Vérification des salons en ligne…|Les salons en ligne sont indisponibles. Le mode solo est accessible.|Réessayer la connexion|Quitter le salon|Voir le résultat|Copiez ce code manuellement",
  "de": "Spiele Portau allein oder fordere Freunde mit einem Lobbycode heraus.|Regeln|Solo spielen|Lobby erstellen|Lobbycode|Beitreten|Code kopieren|Spiel verlassen|Du|Gegner|Computer|Du bist am Zug|Gegner am Zug|Ziehe eine Karte auf ein markiertes Feld oder wähle erst die Karte und dann das Feld.|Karte tauschen (−1)|Hand abwerfen|Revanche|Warte auf einen Gegner…|Warte auf Revanche…|Dein Gegner hat eine Revanche angefragt|Sieg|Niederlage|Unentschieden|Zeit abgelaufen.|Gegner hat die Lobby verlassen.|Verbindung wird wiederhergestellt…|Verbindungsaufbau…|Gib den achtstelligen Lobbycode ein.|Lobby fehlt oder ist abgelaufen.|Lobby ist voll.|Verbindung fehlgeschlagen. Versuche es erneut.|Code kopiert.|Joker|Solo|Runde|Lobby geschlossen.|Zug nicht verfügbar.|Zurück zum Menü|Online-Lobbys werden geprüft…|Online-Lobbys sind nicht verfügbar. Du kannst solo spielen.|Verbindung erneut prüfen|Lobby verlassen|Ergebnis ansehen|Diesen Code manuell kopieren",
  "it": "Gioca a Portau in solitaria o sfida un amico con un codice stanza.|Regole|Gioca in solitaria|Crea stanza|Codice stanza|Entra|Copia codice|Esci|Tu|Avversario|Computer|Il tuo turno|Turno avversario|Trascina una carta su una casella evidenziata oppure seleziona prima la carta e poi la casella.|Scambia carta (−1)|Scarta la mano|Rivincita|In attesa di un avversario…|In attesa della rivincita…|L’avversario ha chiesto la rivincita|Vittoria|Sconfitta|Pareggio|Tempo scaduto.|L’avversario è uscito.|Riconnessione…|Connessione…|Inserisci il codice di otto caratteri.|Stanza scaduta o inesistente.|Stanza piena.|Connessione fallita. Riprova.|Codice copiato.|Jolly|Solitaria|Partita|Stanza chiusa.|Mossa non disponibile.|Torna al menu|Verifica delle stanze online…|Le stanze online non sono disponibili. Puoi giocare in solitaria.|Riprova la connessione|Esci dalla stanza|Vedi risultato|Copia questo codice manualmente",
  "pl": "Zagraj w Portau solo lub wyzwij znajomego za pomocą kodu pokoju.|Zasady|Zagraj solo|Utwórz pokój|Kod pokoju|Dołącz|Kopiuj kod|Opuść grę|Ty|Przeciwnik|Komputer|Twój ruch|Ruch przeciwnika|Przeciągnij kartę na podświetlone pole lub wybierz kartę, a następnie pole.|Wymień kartę (−1)|Odrzuć rękę|Rewanż|Oczekiwanie na przeciwnika…|Oczekiwanie na rewanż…|Przeciwnik poprosił o rewanż|Wygrana|Przegrana|Remis|Minął czas.|Przeciwnik opuścił grę.|Ponowne łączenie…|Łączenie…|Wpisz ośmioznakowy kod pokoju.|Pokój nie istnieje lub wygasł.|Pokój pełny.|Błąd połączenia. Spróbuj ponownie.|Skopiowano kod.|Joker|Solo|Runda|Pokój zamknięty.|Ruch niedostępny.|Wróć do menu|Sprawdzanie pokojów online…|Pokoje online są niedostępne. Możesz zagrać solo.|Ponów połączenie|Opuść pokój|Zobacz wynik|Skopiuj ten kod ręcznie",
  "ru": "Сыграйте в Portau в одиночку или пригласите друга по коду комнаты.|Правила|Играть соло|Создать комнату|Код комнаты|Войти|Скопировать код|Выйти|Вы|Соперник|Компьютер|Ваш ход|Ход соперника|Перетащите карту на подсвеченную ячейку или выберите карту, а затем ячейку.|Обменять карту (−1)|Сбросить руку|Реванш|Ожидание соперника…|Ожидание реванша…|Соперник запросил реванш|Победа|Поражение|Ничья|Время вышло.|Соперник вышел.|Переподключение…|Подключение…|Введите код из восьми символов.|Комната не найдена или срок её действия истёк.|Комната заполнена.|Ошибка подключения. Попробуйте снова.|Код скопирован.|Джокер|Соло|Партия|Комната закрыта.|Ход недоступен.|В меню|Проверка сетевых комнат…|Сетевые комнаты недоступны. Можно сыграть в одиночку.|Повторить подключение|Покинуть комнату|Посмотреть результат|Скопируйте этот код вручную",
  "zh": "单人游玩 Portau，或使用房间码挑战好友。|规则|单人游戏|创建房间|房间码|加入房间|复制房间码|离开游戏|你|对手|电脑|轮到你了|对手回合|将牌拖到高亮的格子上，或先选牌再选格子。|换一张牌（−1）|弃掉手牌|再来一局|等待对手加入…|等待对手再来一局…|对手请求再来一局|胜利|失败|平局|回合超时。|对手已离开。|正在重新连接…|正在连接…|请输入八位房间码。|房间不存在或已过期。|房间已满。|连接失败，请重试。|已复制房间码。|鬼牌|单人|局数|房间已关闭。|无法这样出牌。|返回菜单|正在检查在线房间…|在线房间暂不可用。你仍可进行单人游戏。|重试连接|离开房间|查看结果|请手动复制此代码",
  "ja": "Portau をソロで遊ぶか、ルームコードで友達と対戦しよう。|ルール|ソロで遊ぶ|ルーム作成|ルームコード|ルームに参加|コードをコピー|退出|あなた|対戦相手|コンピューター|あなたのターン|相手のターン|カードを光っているマスにドラッグするか、カード、マスの順に選んでください。|カードを交換（−1）|手札を捨てる|再戦|対戦相手を待っています…|再戦を待っています…|対戦相手が再戦を希望しています|勝利|敗北|引き分け|時間切れです。|相手が退出しました。|再接続中…|接続中…|8文字のコードを入力してください。|ルームが見つからないか期限切れです。|ルームは満員です。|接続に失敗しました。もう一度お試しください。|コードをコピーしました。|ジョーカー|ソロ|ラウンド|ルームが閉じられました。|その手は選べません。|メニューへ|オンラインルームを確認中…|オンラインルームは利用できません。ソロでプレイできます。|接続を再試行|ルームを退出|結果を見る|このコードを手動でコピーしてください",
  "ar": "العب بورتاو منفردًا أو تحدَّ صديقًا باستخدام رمز الغرفة.|القواعد|لعب فردي|إنشاء غرفة|رمز الغرفة|الانضمام|نسخ الرمز|مغادرة اللعبة|أنت|الخصم|الحاسوب|دورك|دور الخصم|اسحب ورقة إلى خانة مضيئة، أو اختر الورقة ثم الخانة.|تبديل ورقة (−1)|تبديل اليد|إعادة المباراة|بانتظار انضمام الخصم…|بانتظار إعادة المباراة…|طلب اللاعب الآخر إعادة المباراة|فوز|خسارة|تعادل|انتهى الوقت.|غادر الخصم.|جارٍ استعادة الاتصال…|جارٍ الاتصال…|أدخل رمز الغرفة المكوّن من ثمانية أحرف أو أرقام.|الغرفة غير موجودة أو منتهية.|الغرفة ممتلئة.|تعذر الاتصال. حاول مجددًا.|تم نسخ الرمز.|جوكر|فردي|الجولة|الغرفة مغلقة.|الحركة غير متاحة.|العودة إلى القائمة|جارٍ فحص الغرف عبر الإنترنت…|الغرف عبر الإنترنت غير متاحة. يمكنك اللعب منفردًا.|إعادة محاولة الاتصال|مغادرة الغرفة|عرض النتيجة|انسخ هذا الرمز يدويًا"
};
  const ruleKeys='closeRules howTo rulePlay scoring ruleTwo ruleFour ruleSeven ruleJoker trading ruleTrade ruleDiscard winning ruleEnd officialRules'.split(' ');
  const rules={
  "en": [
    "Close",
    "On your turn",
    "Each player has four face-up cards. One card starts on the board. Play a card on the empty slot of the same rank, then draw a replacement. A Joker can go in any empty slot.",
    "Points per play",
    "Outside the occupied ranks.",
    "Between two occupied ranks, closer to one than the other.",
    "Exactly halfway between the nearest occupied ranks on either side.",
    "Score a Joker like any other card. Play the matching rank on top of a Joker to take it into your hand. This uses your turn and scores zero.",
    "Trading cards",
    "Spend 1 point to trade one card and keep your turn. Each player gets four trades per match. You can play the new card immediately, or trade it on a later turn.",
    "If you have no legal play, discard your whole hand for four new cards. This ends your turn.",
    "Winning",
    "When all 13 slots are filled, the higher score wins. Equal scores are a draw. In PvP, running out of the 60-second turn timer loses the match.",
    "Official Warframe rules"
  ],
  "es": [
    "Cerrar",
    "En tu turno",
    "Cada jugador tiene cuatro cartas boca arriba. La partida empieza con una carta en el tablero. Coloca una carta en la casilla vacía de su valor y roba otra. El comodín cabe en cualquier casilla vacía.",
    "Puntos por jugada",
    "Fuera del tramo ocupado.",
    "Entre dos valores ocupados, más cerca de uno que del otro.",
    "Justo a mitad de camino entre los valores ocupados más cercanos a cada lado.",
    "El comodín puntúa como cualquier carta. Juega la carta del valor de su casilla para llevarte el comodín a la mano. Esto consume tu turno y da cero puntos.",
    "Cambiar cartas",
    "Gasta 1 punto para cambiar una carta y conservar el turno. Cada jugador tiene cuatro cambios por partida. Puedes jugar la nueva carta de inmediato o cambiarla en un turno posterior.",
    "Si no puedes jugar ninguna carta, descarta toda tu mano y roba cuatro cartas. Así termina tu turno.",
    "Victoria",
    "Al llenarse las 13 casillas, gana quien tenga más puntos. Si hay igualdad, se empata. En PvP, pierdes si se agotan los 60 segundos de tu turno.",
    "Reglas oficiales de Warframe"
  ],
  "pt": [
    "Fechar",
    "Na sua vez",
    "Cada jogador tem quatro cartas abertas. Uma carta começa no tabuleiro. Jogue uma carta na casa vazia de mesmo valor e compre outra. O coringa pode ocupar qualquer casa vazia.",
    "Pontos por jogada",
    "Fora do intervalo das casas ocupadas.",
    "Entre duas casas ocupadas, mais perto de uma delas.",
    "Exatamente no meio das casas ocupadas mais próximas de cada lado.",
    "O coringa pontua como qualquer carta. Jogue uma carta do valor da casa ocupada pelo coringa para pegá-lo. Isso encerra sua vez e vale zero pontos.",
    "Trocar cartas",
    "Gaste 1 ponto para trocar uma carta e continuar sua vez. Cada jogador pode fazer quatro trocas por partida. A carta nova pode ser jogada imediatamente ou trocada em um turno posterior.",
    "Se não houver jogada possível, descarte a mão inteira e compre quatro cartas. Isso encerra sua vez.",
    "Vitória",
    "Quando as 13 casas estiverem preenchidas, vence quem tiver mais pontos. Pontuações iguais dão empate. No PvP, você perde se os 60 segundos da sua vez acabarem.",
    "Regras oficiais do Warframe"
  ],
  "fr": [
    "Fermer",
    "À votre tour",
    "Chaque joueur a quatre cartes face visible. Une carte occupe déjà le plateau. Posez une carte sur la case libre de même valeur puis piochez. Un joker peut occuper toute case libre.",
    "Points par coup",
    "En dehors des cases déjà occupées.",
    "Entre deux cases occupées, plus près de l’une que de l’autre.",
    "Exactement à mi-chemin entre les cases occupées les plus proches de chaque côté.",
    "Un joker rapporte les points habituels. Posez une carte de la valeur de sa case pour prendre le joker en main. Ce coup utilise votre tour et rapporte zéro point.",
    "Échanger des cartes",
    "Dépensez 1 point pour échanger une carte et continuer votre tour. Chaque joueur dispose de quatre échanges par partie. La nouvelle carte peut être jouée tout de suite ou échangée lors d’un prochain tour.",
    "Si aucun coup n’est possible, défaussez toute votre main et piochez quatre cartes. Votre tour se termine.",
    "Victoire",
    "Quand les 13 cases sont remplies, le meilleur score gagne. Des scores identiques donnent un match nul. En JcJ, vous perdez si les 60 secondes de votre tour s’écoulent.",
    "Règles officielles de Warframe"
  ],
  "de": [
    "Schließen",
    "Dein Zug",
    "Jeder hat vier offene Handkarten. Eine Karte liegt bereits aus. Lege eine Karte auf das freie Feld mit demselben Rang und ziehe nach. Ein Joker passt auf jedes freie Feld.",
    "Punkte pro Zug",
    "Außerhalb des belegten Bereichs.",
    "Zwischen zwei belegten Feldern, näher an einem davon.",
    "Genau in der Mitte zwischen den nächsten belegten Feldern auf beiden Seiten.",
    "Ein ausgespielter Joker zählt wie jede andere Karte. Lege den passenden Rang auf das vom Joker belegte Feld, um ihn auf die Hand zu nehmen. Das verbraucht deinen Zug und bringt null Punkte.",
    "Karten tauschen",
    "Für 1 Punkt kannst du eine Karte tauschen und am Zug bleiben. Jeder hat vier Tauschmöglichkeiten pro Partie. Die neue Karte kannst du sofort spielen oder in einem späteren Zug tauschen.",
    "Wenn kein Zug möglich ist, wirf deine Hand ab und ziehe vier Karten. Damit endet dein Zug.",
    "Spielende",
    "Sind alle 13 Felder belegt, gewinnt die höhere Punktzahl. Gleichstand ergibt ein Unentschieden. Im PvP verlierst du, wenn deine 60 Sekunden pro Zug ablaufen.",
    "Offizielle Warframe-Regeln"
  ],
  "it": [
    "Chiudi",
    "Il tuo turno",
    "Ogni giocatore ha quattro carte scoperte. Si inizia con una carta sul tabellone. Gioca una carta sulla casella libera dello stesso valore, poi pescane un’altra. Il jolly può occupare qualsiasi casella libera.",
    "Punti per giocata",
    "Fuori dall’intervallo delle caselle occupate.",
    "Tra due caselle occupate, più vicino a una delle due.",
    "Esattamente a metà tra le caselle occupate più vicine a sinistra e a destra.",
    "Il jolly dà punti come le altre carte. Gioca la carta del valore della sua casella per prendere il jolly in mano. Questa mossa consuma il turno e vale zero punti.",
    "Scambio di carte",
    "Spendi 1 punto per scambiare una carta e proseguire il turno. Ogni giocatore ha quattro scambi per partita. Puoi giocare subito la nuova carta o scambiarla in un turno successivo.",
    "Se non hai mosse legali, scarta tutta la mano e pesca quattro carte. Il tuo turno termina.",
    "Vittoria",
    "Quando tutte le 13 caselle sono occupate, vince chi ha più punti. A parità di punti la partita è patta. In PvP perdi se scadono i 60 secondi del tuo turno.",
    "Regole ufficiali di Warframe"
  ],
  "pl": [
    "Zamknij",
    "Twój ruch",
    "Każdy gracz ma cztery odkryte karty. Na początku na planszy leży jedna karta. Połóż kartę na wolnym polu o tej samej wartości i dobierz następną. Joker pasuje na dowolne wolne pole.",
    "Punkty za ruch",
    "Poza zakresem zajętych pól.",
    "Między dwoma zajętymi polami, bliżej jednego z nich.",
    "Dokładnie w połowie drogi między najbliższymi zajętymi polami po obu stronach.",
    "Joker punktuje jak każda inna karta. Zagraj kartę o wartości pola zajmowanego przez jokera, aby wziąć go do ręki. To kończy turę i daje zero punktów.",
    "Wymiana kart",
    "Wydaj 1 punkt, aby wymienić kartę i kontynuować turę. Każdy ma cztery wymiany na partię. Nową kartę możesz zagrać od razu albo wymienić w późniejszej turze.",
    "Jeśli nie możesz zagrać żadnej karty, odrzuć całą rękę i dobierz cztery karty. To kończy turę.",
    "Wygrana",
    "Po zapełnieniu wszystkich 13 pól wygrywa osoba z większą liczbą punktów. Równe wyniki oznaczają remis. W PvP przegrywasz po upływie 60 sekund na swój ruch.",
    "Oficjalne zasady Warframe"
  ],
  "ru": [
    "Закрыть",
    "Ваш ход",
    "У каждого игрока четыре открытые карты. В начале на поле лежит одна карта. Положите карту в свободную ячейку того же достоинства и возьмите новую. Джокер подходит для любой свободной ячейки.",
    "Очки за ход",
    "За пределами занятых ячеек.",
    "Между двумя занятыми ячейками, ближе к одной из них.",
    "Ровно посередине между ближайшими занятыми ячейками слева и справа.",
    "Джокер приносит столько же очков, сколько обычная карта. Сыграйте карту нужного достоинства в занятую джокером ячейку, чтобы забрать его в руку. На это уходит ход, очки не начисляются.",
    "Обмен карт",
    "Потратьте 1 очко, чтобы обменять карту и продолжить ход. У каждого игрока четыре обмена за партию. Новую карту можно сразу сыграть или обменять в один из следующих ходов.",
    "Если ходов нет, сбросьте всю руку и возьмите четыре карты. На этом ход заканчивается.",
    "Победа",
    "Когда заняты все 13 ячеек, побеждает игрок с большим счётом. При равном счёте объявляется ничья. В PvP игрок проигрывает, если истекли 60 секунд его хода.",
    "Официальные правила Warframe"
  ],
  "zh": [
    "关闭",
    "你的回合",
    "每人有四张明牌，棋盘上已有一张起始牌。将一张牌放入点数相同的空格，然后补一张牌。鬼牌可以放入任意空格。",
    "出牌得分",
    "位于已占格子的范围以外。",
    "位于两个已占格子之间，且更靠近其中一侧。",
    "与左右两侧最近的已占格子距离相等。",
    "鬼牌和普通牌的计分方式相同。在鬼牌所在格放入对应点数的牌，即可把鬼牌收入手中。此操作消耗本回合，得零分。",
    "换牌",
    "花费 1 分可以换一张牌，并继续本回合。每人每局最多换四次。新牌可以立即打出，也可以在之后的回合换掉。",
    "如果没有任何牌可出，可以弃掉全部手牌，再摸四张。此操作结束本回合。",
    "胜负",
    "填满全部 13 格后，分数较高者获胜，同分则平局。在 PvP 中，每回合限时 60 秒，超时即判负。",
    "Warframe 官方规则"
  ],
  "ja": [
    "閉じる",
    "自分のターン",
    "各プレイヤーの手札は4枚で、互いに見えます。最初に盤面に1枚置かれます。手札を同じランクの空きマスに置き、1枚引きます。ジョーカーはどの空きマスにも置けます。",
    "得点",
    "すでにカードがある範囲の外に置く。",
    "カードとカードの間で、片方により近いマスに置く。",
    "左右で最も近いカードのちょうど中間に置く。",
    "ジョーカーも同じ方法で得点します。ジョーカーのマスにそのランクのカードを置くと、ジョーカーを手札に加えられます。この手は0点で、ターンが終了します。",
    "カード交換",
    "1点を使って手札を1枚交換し、ターンを続けられます。交換は1人につき1試合4回までです。引いたカードはすぐに出せますが、交換できるのは次のターン以降です。",
    "出せるカードがない場合、手札をすべて捨てて4枚引けます。これでターンは終了します。",
    "勝敗",
    "13マスすべてが埋まると、高得点のプレイヤーが勝利します。同点は引き分けです。PvPでは自分のターンの制限時間60秒を過ぎると敗北します。",
    "Warframe 公式ルール"
  ],
  "ar": [
    "إغلاق",
    "في دورك",
    "لدى كل لاعب أربع أوراق مكشوفة. تبدأ المباراة بورقة واحدة على اللوح. ضع ورقة في خانة فارغة من الرتبة نفسها ثم اسحب بديلًا لها. يمكنك وضع الجوكر في أي خانة فارغة.",
    "النقاط لكل حركة",
    "خارج نطاق الخانات المشغولة.",
    "بين خانتين مشغولتين وعلى مسافة أقرب إلى إحداهما.",
    "في منتصف المسافة تمامًا بين أقرب خانتين مشغولتين على الجانبين.",
    "يُحسب الجوكر مثل أي ورقة أخرى. ضع ورقة تطابق رتبة الخانة التي يشغلها الجوكر لتأخذه إلى يدك. تستهلك هذه الحركة دورك وتمنحك صفرًا من النقاط.",
    "تبديل الأوراق",
    "أنفق نقطة واحدة لتبديل ورقة ومتابعة دورك. لكل لاعب أربع عمليات تبديل في المباراة. يمكنك لعب الورقة الجديدة فورًا أو تبديلها في دور لاحق.",
    "إذا تعذّر عليك لعب أي ورقة، فتخلّص من يدك كاملة واسحب أربع أوراق جديدة. ينتهي دورك بذلك.",
    "الفوز",
    "عند امتلاء الخانات الثلاث عشرة يفوز صاحب أعلى رصيد، وإذا تساوى الرصيدان تنتهي المباراة بالتعادل. في اللعب ضد لاعب آخر، تخسر إذا انقضت مهلة دورك البالغة 60 ثانية.",
    "قواعد Warframe الرسمية"
  ]
};
  const turns={
    "en": "Now|Up next|Computer’s turn|Perfect|Playing…",
    "es": "Ahora|A continuación|Turno del ordenador|Perfecto|Jugando…",
    "pt": "Agora|A seguir|Vez do computador|Perfeito|Jogando…",
    "fr": "En jeu|À suivre|Tour de l’ordinateur|Parfait|Coup en cours…",
    "ru": "Ходит|Далее|Ход компьютера|Идеально|Ход…",
    "de": "Am Zug|Danach|Computer am Zug|Perfekt|Zug läuft…",
    "it": "Di turno|Poi|Turno del computer|Perfetto|Mossa in corso…",
    "pl": "Teraz|Następnie|Ruch komputera|Idealnie|Zagrywanie…",
    "zh": "当前|下一位|电脑的回合|完美|出牌中…",
    "ja": "手番|次の番|コンピューターの番|パーフェクト|プレイ中…",
    "ar": "الآن|التالي|دور الحاسوب|مثالي|جارٍ اللعب…"
  };
  window.portauWords={};
  for(const [lang,row] of Object.entries(rows)){
    const words=row.split('|');
    const [now,next,cpuTurn,perfect,playing]=turns[lang].split('|');
    window.portauWords[lang]={title:'Portau',now,next,cpuTurn,perfect,playing,...Object.fromEntries(keys.map((k,i)=>[k,words[i]]))};
    ruleKeys.forEach((key,i)=>{window.portauWords[lang][key]=rules[lang][i]});
  }
})();
Object.assign(window.portauWords,{
  "ko": {"title":"Portau","now":"현재","next":"다음","cpuTurn":"컴퓨터 차례","perfect":"퍼펙트","playing":"플레이 중…","about":"혼자 Portau를 즐기거나 로비 코드로 친구와 대결하세요.","rules":"규칙","solo":"혼자 플레이","create":"로비 만들기","code":"참가 코드","join":"로비 참가","copy":"코드 복사","leave":"게임 나가기","you":"나","opponent":"상대","cpu":"컴퓨터","mine":"내 차례","theirs":"상대 차례","hint":"카드를 강조된 칸으로 드래그하거나 카드와 칸을 차례로 선택하세요.","trade":"카드 교환(−1)","all":"손패 버리기","again":"재대결","waiting":"상대 참가 대기 중…","rematchWait":"재대결 대기 중…","wants":"상대가 재대결을 요청했습니다","win":"승리","lose":"패배","draw":"무승부","timeout":"제한 시간이 지났습니다.","left":"상대가 나갔습니다.","reconnect":"다시 연결 중…","connecting":"연결 중…","badCode":"여덟 자리 로비 코드를 입력하세요.","missing":"로비를 찾을 수 없거나 로비가 만료되었습니다.","full":"로비가 가득 찼습니다.","failed":"연결하지 못했습니다. 다시 시도하세요.","copied":"코드를 복사했습니다.","joker":"조커","single":"솔로","round":"라운드","closed":"로비가 닫혔습니다.","invalid":"이렇게 놓을 수 없습니다.","menu":"메뉴로 돌아가기","checking":"온라인 로비 확인 중…","unavailable":"온라인 로비를 사용할 수 없습니다. 혼자 플레이할 수 있습니다.","retry":"다시 연결","leaveLobby":"로비 나가기","viewResult":"결과 보기","manual":"이 코드를 직접 복사하세요","closeRules":"닫기","howTo":"내 차례에 할 일","rulePlay":"각 플레이어가 카드 네 장을 앞면이 보이게 들고 시작하며, 판에는 카드 한 장이 놓입니다. 카드와 같은 숫자의 빈칸에 카드를 놓고 새 카드 한 장을 뽑으세요. 조커는 아무 빈칸에나 놓을 수 있습니다.","scoring":"카드를 놓을 때 얻는 점수","ruleTwo":"이미 놓인 카드들의 숫자 범위 바깥에 놓을 때","ruleFour":"두 카드 사이에서 어느 한쪽에 더 가깝게 놓을 때","ruleSeven":"양쪽에서 가장 가까운 두 카드의 정확한 중간에 놓을 때","ruleJoker":"조커의 점수도 다른 카드와 같습니다. 조커가 놓인 칸의 숫자와 같은 카드를 그 위에 놓으면 조커를 손패로 가져옵니다. 점수는 얻지 못하며 차례가 끝납니다.","trading":"카드 교환","ruleTrade":"1점을 내고 카드를 한 장 교환하면 차례가 유지됩니다. 각 플레이어는 한 판에 네 번 교환할 수 있습니다. 새 카드는 바로 내거나 다음 차례에 교환할 수 있습니다.","ruleDiscard":"낼 카드가 없으면 손패를 모두 버리고 새 카드 네 장을 뽑으세요. 그러면 차례가 끝납니다.","winning":"승리 조건","ruleEnd":"13칸이 모두 채워졌을 때 더 높은 점수를 얻은 사람이 승리합니다. 동점이면 무승부입니다. 대인전에서는 한 차례의 제한 시간 60초를 초과하면 패배합니다.","officialRules":"워프레임 공식 규칙"},
  "tr": {"title":"Portau","now":"Şimdi","next":"Sıradaki","cpuTurn":"Sıra bilgisayarda","perfect":"Kusursuz","playing":"Oynanıyor…","about":"Portau’yu tek başınıza oynayın veya lobi koduyla bir arkadaşınıza meydan okuyun.","rules":"Kurallar","solo":"Tek başına oyna","create":"Lobi oluştur","code":"Katılım kodu","join":"Lobiye katıl","copy":"Kodu kopyala","leave":"Oyundan ayrıl","you":"Siz","opponent":"Rakip","cpu":"Bilgisayar","mine":"Sıra sizde","theirs":"Sıra rakipte","hint":"Bir kartı vurgulanan yuvaya sürükleyin veya önce kartı, ardından yuvayı seçin.","trade":"Kart değiştir (−1)","all":"Eli at","again":"Rövanş","waiting":"Rakibinizin katılması bekleniyor…","rematchWait":"Rövanş bekleniyor…","wants":"Diğer oyuncu rövanş istedi","win":"Galibiyet","lose":"Mağlubiyet","draw":"Beraberlik","timeout":"Hamle süresi doldu.","left":"Rakip ayrıldı.","reconnect":"Yeniden bağlanılıyor…","connecting":"Bağlanılıyor…","badCode":"Sekiz karakterli lobi kodunu girin.","missing":"Lobi bulunamadı veya süresi doldu.","full":"Lobi dolu.","failed":"Bağlantı kurulamadı. Tekrar deneyin.","copied":"Kod kopyalandı.","joker":"Joker","single":"Tek oyuncu","round":"Tur","closed":"Lobi kapandı.","invalid":"Bu hamle yapılamaz.","menu":"Menüye dön","checking":"Çevrimiçi lobiler kontrol ediliyor…","unavailable":"Çevrimiçi lobilere erişilemiyor. Tek başınıza oynayabilirsiniz.","retry":"Yeniden bağlan","leaveLobby":"Lobiden ayrıl","viewResult":"Sonucu göster","manual":"Bu kodu kendiniz kopyalayın","closeRules":"Kapat","howTo":"Sıra size geldiğinde","rulePlay":"Her oyuncunun elinde dört açık kart bulunur. Oyun alanında bir kartla başlanır. Elinizden bir kartı aynı değerdeki boş yuvaya yerleştirin ve yerine yeni bir kart çekin. Jokeri istediğiniz boş yuvaya oynayabilirsiniz.","scoring":"Hamle başına puan","ruleTwo":"Dolu yuvaların oluşturduğu aralığın dışına oynarsanız.","ruleFour":"İki dolu yuvanın arasına, birine daha yakın olacak şekilde oynarsanız.","ruleSeven":"İki yandaki en yakın dolu yuvaların tam ortasına oynarsanız.","ruleJoker":"Joker diğer kartlar gibi puan kazandırır. Jokerin bulunduğu yuvanın değerine uygun bir kartı onun üzerine oynayarak jokeri elinize alabilirsiniz. Bu hamle puan kazandırmaz ve sıranız sona erer.","trading":"Kart değiştirme","ruleTrade":"1 puan harcayarak sıranızı kaybetmeden bir kart değiştirebilirsiniz. Her oyuncunun maç başına dört değişim hakkı vardır. Yeni kartı hemen oynayabilir veya sonraki bir turda değiştirebilirsiniz.","ruleDiscard":"Oynayabileceğiniz kart yoksa elinizdeki tüm kartları atıp dört yeni kart çekin. Bu işlem sıranızı bitirir.","winning":"Kazanma koşulları","ruleEnd":"13 yuva da dolduğunda puanı yüksek olan kazanır. Puanlar eşitse maç berabere biter. PvP’de 60 saniyelik hamle süresini aşan oyuncu maçı kaybeder.","officialRules":"Resmî Warframe kuralları"},
  "uk": {"title":"Portau","now":"Зараз","next":"Далі","cpuTurn":"Хід комп’ютера","perfect":"Ідеально","playing":"Розіграш…","about":"Грайте в Portau самостійно або запросіть друга за кодом кімнати.","rules":"Правила","solo":"Грати самостійно","create":"Створити кімнату","code":"Код кімнати","join":"Увійти в кімнату","copy":"Копіювати код","leave":"Вийти з гри","you":"Ви","opponent":"Суперник","cpu":"Комп’ютер","mine":"Ваш хід","theirs":"Хід суперника","hint":"Перетягніть карту на підсвічену комірку або виберіть спочатку карту, а потім комірку.","trade":"Обміняти карту (−1)","all":"Скинути всі карти","again":"Реванш","waiting":"Очікування на суперника…","rematchWait":"Очікування на реванш…","wants":"Суперник запропонував реванш","win":"Перемога","lose":"Поразка","draw":"Нічия","timeout":"Час на хід минув.","left":"Суперник вийшов.","reconnect":"Повторне підключення…","connecting":"Підключення…","badCode":"Уведіть код кімнати з восьми символів.","missing":"Кімнату не знайдено або час її дії минув.","full":"Кімната заповнена.","failed":"Не вдалося підключитися. Повторіть спробу.","copied":"Код скопійовано.","joker":"Джокер","single":"Соло","round":"Раунд","closed":"Кімнату закрито.","invalid":"Хід недоступний.","menu":"До меню","checking":"Перевірка мережевих кімнат…","unavailable":"Мережеві кімнати недоступні. Можна зіграти самостійно.","retry":"Підключитися ще раз","leaveLobby":"Вийти з кімнати","viewResult":"Переглянути результат","manual":"Скопіюйте цей код вручну","closeRules":"Закрити","howTo":"Під час вашого ходу","rulePlay":"У кожного гравця чотири відкриті карти. На початку на полі лежить одна карта. Покладіть карту у вільну комірку того самого номіналу й візьміть нову. Джокера можна покласти в будь-яку вільну комірку.","scoring":"Очки за хід","ruleTwo":"Поза межами зайнятих комірок.","ruleFour":"Між двома зайнятими комірками, ближче до однієї з них.","ruleSeven":"Рівно посередині між найближчими зайнятими комірками ліворуч і праворуч.","ruleJoker":"Джокер приносить очки, як і будь-яка інша карта. Покладіть на нього карту відповідного номіналу, щоб забрати джокера собі. Це завершує хід і не дає очок.","trading":"Обмін карт","ruleTrade":"Витратьте 1 очко, щоб обміняти одну карту й продовжити хід. Кожен гравець має чотири обміни за матч. Нову карту можна зіграти одразу або обміняти під час одного з наступних ходів.","ruleDiscard":"Якщо дозволених ходів немає, скиньте всі карти й візьміть чотири нові. На цьому ваш хід завершується.","winning":"Перемога","ruleEnd":"Коли заповнені всі 13 комірок, виграє гравець із більшою кількістю очок. За рівного рахунку — нічия. У PvP гравець, який не встиг зробити хід за 60 секунд, програє матч.","officialRules":"Офіційні правила Warframe"},
  "th": {"title":"Portau","now":"ตอนนี้","next":"ตาถัดไป","cpuTurn":"ตาคอมพิวเตอร์","perfect":"สมบูรณ์แบบ","playing":"กำลังเล่น…","about":"เล่น Portau คนเดียวหรือท้าเพื่อนด้วยรหัสห้อง","rules":"กติกา","solo":"เล่นคนเดียว","create":"สร้างห้อง","code":"รหัสเข้าห้อง","join":"เข้าห้อง","copy":"คัดลอกรหัส","leave":"ออกจากเกม","you":"คุณ","opponent":"คู่แข่ง","cpu":"คอมพิวเตอร์","mine":"ตาคุณ","theirs":"ตาคู่แข่ง","hint":"ลากไพ่ไปยังช่องที่ไฮไลต์ หรือเลือกไพ่แล้วเลือกช่อง","trade":"แลกไพ่ (−1)","all":"ทิ้งไพ่ทั้งมือ","again":"เล่นอีกครั้ง","waiting":"กำลังรอคู่แข่งเข้าร่วม…","rematchWait":"กำลังรอเล่นอีกครั้ง…","wants":"อีกฝ่ายขอเล่นอีกครั้ง","win":"ชนะ","lose":"แพ้","draw":"เสมอ","timeout":"หมดเวลาเล่นในตานี้","left":"คู่แข่งออกไปแล้ว","reconnect":"กำลังเชื่อมต่อใหม่…","connecting":"กำลังเชื่อมต่อ…","badCode":"กรอกรหัสห้องแปดตัวอักษร","missing":"ไม่พบห้องหรือห้องหมดอายุแล้ว","full":"ห้องเต็มแล้ว","failed":"เชื่อมต่อไม่สำเร็จ ลองอีกครั้ง","copied":"คัดลอกรหัสแล้ว","joker":"โจ๊กเกอร์","single":"เล่นเดี่ยว","round":"รอบ","closed":"ห้องนี้ปิดแล้ว","invalid":"เดินแบบนี้ไม่ได้","menu":"กลับสู่เมนู","checking":"กำลังตรวจสอบห้องออนไลน์…","unavailable":"ห้องออนไลน์ไม่พร้อมใช้งาน เล่นคนเดียวได้เลย","retry":"ลองเชื่อมต่ออีกครั้ง","leaveLobby":"ออกจากห้อง","viewResult":"ดูผล","manual":"คัดลอกรหัสนี้ด้วยตนเอง","closeRules":"ปิด","howTo":"เมื่อถึงตาคุณ","rulePlay":"ผู้เล่นแต่ละคนมีไพ่หงายสี่ใบ บนกระดานมีไพ่เริ่มต้นหนึ่งใบ วางไพ่ในช่องว่างที่มีแต้มตรงกัน แล้วจั่วไพ่ทดแทนหนึ่งใบ โจ๊กเกอร์วางได้ในช่องว่างทุกช่อง","scoring":"คะแนนต่อการวางไพ่","ruleTwo":"อยู่นอกช่วงแต้มของไพ่ที่วางแล้ว","ruleFour":"อยู่ระหว่างไพ่สองใบที่วางแล้ว โดยใกล้ฝั่งหนึ่งมากกว่าอีกฝั่ง","ruleSeven":"อยู่กึ่งกลางพอดีระหว่างไพ่ที่ใกล้ที่สุดของทั้งสองฝั่ง","ruleJoker":"โจ๊กเกอร์คิดคะแนนเหมือนไพ่ทั่วไป หากวางไพ่แต้มตรงช่องทับโจ๊กเกอร์ จะได้โจ๊กเกอร์มาไว้ในมือ การทำเช่นนี้จะจบตาของคุณโดยไม่ได้คะแนน","trading":"การแลกไพ่","ruleTrade":"ใช้ 1 คะแนนเพื่อแลกไพ่หนึ่งใบและเล่นต่อในตาเดิม ผู้เล่นแต่ละคนแลกได้สี่ครั้งต่อเกม คุณเล่นไพ่ใบใหม่ได้ทันทีหรือเก็บไว้แลกในตาหลัง","ruleDiscard":"หากไม่มีไพ่ที่เล่นได้ตามกติกา ให้ทิ้งไพ่ทั้งมือเพื่อจั่วใหม่สี่ใบ แล้วจบตาของคุณ","winning":"การตัดสินผู้ชนะ","ruleEnd":"เมื่อวางไพ่ครบทั้ง 13 ช่อง ผู้ที่มีคะแนนสูงกว่าจะชนะ คะแนนเท่ากันถือว่าเสมอ ในโหมด PvP หากหมดเวลา 60 วินาทีในตาของคุณ คุณจะแพ้เกมทันที","officialRules":"กติกาทางการของ Warframe"},
  "zh-Hant": {"title":"Portau","now":"目前","next":"下一位","cpuTurn":"電腦的回合","perfect":"完美","playing":"出牌中…","about":"單人遊玩 Portau，或使用房間代碼挑戰好友。","rules":"規則","solo":"單人遊戲","create":"建立房間","code":"房間代碼","join":"加入房間","copy":"複製房間代碼","leave":"離開遊戲","you":"你","opponent":"對手","cpu":"電腦","mine":"輪到你了","theirs":"對手回合","hint":"將牌拖到反白的格子上，或先選牌再選格子。","trade":"換一張牌（−1）","all":"棄掉手牌","again":"再來一局","waiting":"等待對手加入…","rematchWait":"等待對手再來一局…","wants":"對手請求再來一局","win":"勝利","lose":"失敗","draw":"平手","timeout":"回合逾時。","left":"對手已離開。","reconnect":"正在重新連線…","connecting":"正在連線…","badCode":"請輸入八碼房間代碼。","missing":"房間不存在或已過期。","full":"房間已滿。","failed":"連線失敗，請重試。","copied":"已複製房間代碼。","joker":"鬼牌","single":"單人","round":"局數","closed":"房間已關閉。","invalid":"這張牌不能放在這裡。","menu":"返回選單","checking":"正在檢查線上房間…","unavailable":"線上房間暫時無法使用。你仍可進行單人遊戲。","retry":"重試連線","leaveLobby":"離開房間","viewResult":"查看結果","manual":"請手動複製此代碼","closeRules":"關閉","howTo":"你的回合","rulePlay":"每人有四張明牌，牌桌上已有一張起始牌。將一張牌放入點數相同的空格，再補一張牌。鬼牌可放入任一空格。","scoring":"出牌得分","ruleTwo":"放在目前所有牌的點數範圍之外。","ruleFour":"放在兩張牌之間，且較靠近其中一張。","ruleSeven":"正好放在左右兩側最近的兩張牌的中點。","ruleJoker":"鬼牌的計分方式與一般牌相同。將點數相符的牌放到鬼牌上，就能把鬼牌收回手中。此舉會結束你的回合，且不計分。","trading":"換牌","ruleTrade":"花費 1 分可以換一張牌，並繼續本回合。每人每局最多換四次。新牌可以立即打出，也可以在之後的回合換掉。","ruleDiscard":"若沒有任何牌可出，可以棄掉所有手牌再抽四張。這會結束你的回合。","winning":"勝負","ruleEnd":"填滿全部 13 格後，分數較高者獲勝，同分則平手。在 PvP 中，每回合限時 60 秒，逾時即判負。","officialRules":"Warframe 官方規則"}
});

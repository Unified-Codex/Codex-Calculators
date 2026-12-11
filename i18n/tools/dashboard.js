window.dashboardWords=(()=>{
  const keys=["introTitle","introMessage","gotIt","winter","spring","summer","autumn","todo","prize","override","birthday","choose","personal","deviation","risk","elite","crimson","amber","azure","anemic","title","about","cycles","fissures","arb","bounties","weekly","favorites","circuit","vendors","sortie","hunt","incursions","news","events","invasions","deep","temporal","nightwave","calendar","edit","done","hint","reset","up","down","more","less","daily","week","checking","updated","saved","partial","none","empty","start","end","refresh","pulses","purchased","day","night","warm","cold","anger","fear","joy","envy","sorrow","next","current","unavailable","open","offers","actDaily","actWeekly","actElite","arbFav","arbAll","arbEmpty"];
  const arbitration={
  "en": "Favorites Only|All|Star a node in Arbitration Tracker to see its upcoming missions here.",
  "es": "Solo favoritos|Todos|Marca un nodo como favorito en el rastreador de Arbitrajes para ver aquí sus próximas misiones.",
  "pt": "Só favoritos|Todos|Adicione um nodo aos favoritos no rastreador de Arbitragens para ver aqui as próximas missões.",
  "fr": "Favoris uniquement|Tous|Ajoutez un nœud aux favoris dans le suivi des Arbitrages pour voir ses prochaines missions ici.",
  "ru": "Только избранное|Все|Добавьте узел в избранное в трекере Арбитражей, чтобы видеть здесь его ближайшие миссии.",
  "de": "Nur Favoriten|Alle|Markiere einen Knoten im Schiedsgericht-Tracker als Favorit, um hier seine nächsten Missionen zu sehen.",
  "it": "Solo preferiti|Tutti|Aggiungi un nodo ai preferiti nel registro degli Arbitrati per vedere qui le prossime missioni.",
  "pl": "Tylko ulubione|Wszystkie|Dodaj węzeł do ulubionych w harmonogramie Arbitraży, aby zobaczyć tu jego najbliższe misje.",
  "zh": "仅收藏|全部|在仲裁追踪器中收藏节点，即可在此查看该节点即将开放的任务。",
  "ja": "お気に入りのみ|すべて|仲裁トラッカーでノードをお気に入りに追加すると、今後のミッションがここに表示されます。",
  "ar": "المفضلة فقط|الكل|أضف عقدة إلى المفضلة في متتبع التحكيم لعرض مهامها القادمة هنا."
};
  const tiers={
  "en": "Daily|Weekly|Elite Weekly",
  "es": "Diario|Semanal|Semanal de élite",
  "pt": "Diário|Semanal|Semanal de elite",
  "fr": "Quotidien|Hebdomadaire|Hebdomadaire élite",
  "ru": "Ежедневные|Еженедельные|Элитные еженедельные",
  "de": "Täglich|Wöchentlich|Elite wöchentlich",
  "it": "Giornaliero|Settimanale|Settimanale élite",
  "pl": "Dzienne|Tygodniowe|Elitarne tygodniowe",
  "zh": "每日|每周|每周精英",
  "ja": "デイリー|ウィークリー|エリートウィークリー",
  "ar": "يومية|أسبوعية|أسبوعية للنخبة"
};
  const intro={
  "en": [
    "Welcome to Live Dashboard",
    "Check live missions, rewards, and reset timers here. Use Back to Tools above to explore all the calculators and trackers or choose a different default page.",
    "Got it"
  ],
  "es": [
    "Te damos la bienvenida al panel en vivo",
    "Consulta misiones, recompensas y reinicios. Usa el botón de arriba para volver a las herramientas, explorar las calculadoras o elegir otra página de inicio.",
    "Entendido"
  ],
  "pt": [
    "Boas-vindas ao painel ao vivo",
    "Confira missões, recompensas e tempos de reinício. Use o botão acima para voltar às ferramentas, explorar as calculadoras ou mudar a página inicial.",
    "Entendi"
  ],
  "fr": [
    "Bienvenue sur le tableau de bord en direct",
    "Retrouvez les missions, récompenses et comptes à rebours. Utilisez le bouton ci-dessus pour revenir aux outils, découvrir les calculateurs ou choisir une autre page d’accueil.",
    "Compris"
  ],
  "ru": [
    "Добро пожаловать в сводку в реальном времени",
    "Здесь показаны миссии, награды и время до сброса. Кнопка выше откроет все инструменты, где можно выбрать другую стартовую страницу.",
    "Понятно"
  ],
  "de": [
    "Willkommen im Live-Dashboard",
    "Hier findest du laufende Missionen, Belohnungen und Reset-Timer. Mit der Taste oben kommst du zur Werkzeugübersicht mit allen Rechnern und Trackern und kannst eine andere Startseite wählen.",
    "Verstanden"
  ],
  "it": [
    "Benvenuti nel pannello in tempo reale",
    "Qui trovi missioni, ricompense e conti alla rovescia. Usa il pulsante in alto per tornare agli strumenti, esplorare i calcolatori o scegliere un’altra pagina iniziale.",
    "Ho capito"
  ],
  "pl": [
    "Witaj w panelu na żywo",
    "Tutaj znajdziesz misje, nagrody i czas do resetu. Użyj przycisku powyżej, aby wrócić do narzędzi, poznać kalkulatory i wybrać inną stronę startową.",
    "Rozumiem"
  ],
  "zh": [
    "欢迎使用实时总览",
    "在这里查看当前任务、奖励和重置倒计时。使用上方的按钮返回工具页面，浏览所有计算器和追踪器，或选择其他默认页面。",
    "知道了"
  ],
  "ja": [
    "ライブダッシュボードへようこそ",
    "進行中のミッション、報酬、リセットまでの時間を確認できます。上のボタンからツール一覧に戻ると、各種計算機やトラッカーを開いたり、初期ページを変更したりできます。",
    "わかりました"
  ],
  "ar": [
    "مرحبًا بك في لوحة المتابعة المباشرة",
    "تابع المهام الحالية والمكافآت ومواعيد إعادة الضبط. استخدم الزر أعلاه للعودة إلى الأدوات واستكشاف الحاسبات وأدوات المتابعة أو اختيار صفحة افتراضية أخرى.",
    "فهمت"
  ]
};
  const details={
  "en": "Winter|Spring|Summer|Autumn|To Do|Big Prize!|Hex Override|Birthday|Choose one|Personal modifiers|Deviation|Risk|Elite risk|Crimson Archon Shard|Amber Archon Shard|Azure Archon Shard|Shields and Overshields are capped at 500.",
  "es": "Invierno|Primavera|Verano|Otoño|Tarea|¡Gran premio!|Anulación Hex|Cumpleaños|Elige una opción|Modificadores personales|Desviación|Riesgo|Riesgo de élite|Fragmento de Arconte carmesí|Fragmento de Arconte ámbar|Fragmento de Arconte azur|Los escudos y los Sobrescudos tienen un límite de 500.",
  "pt": "Inverno|Primavera|Verão|Outono|Tarefa|Grande prêmio!|Substituição Hex|Aniversário|Escolha uma opção|Modificadores pessoais|Desvio|Risco|Risco de elite|Fragmento de Arconte Carmesim|Fragmento de Arconte Âmbar|Fragmento de Arconte Azul|Escudos e Sobrescudos têm limite de 500.",
  "fr": "Hiver|Printemps|Été|Automne|À faire|Gros lot !|Surcharge de l’Hexagone|Anniversaire|Choisissez une option|Modificateurs personnels|Déviation|Risque|Risque élite|Fragment d’Archonte écarlate|Fragment d’Archonte ambre|Fragment d’Archonte azur|Les boucliers et les surboucliers sont limités à 500.",
  "ru": "Зима|Весна|Лето|Осень|Задание|Главный приз!|Усиление Гекса|День рождения|Выберите один вариант|Личные модификаторы|Отклонение|Риск|Элитный риск|Багровый осколок Архонта|Янтарный осколок Архонта|Лазурный осколок Архонта|Щиты и сверхщиты ограничены 500 единицами.",
  "de": "Winter|Frühling|Sommer|Herbst|Aufgabe|Hauptpreis!|Hex-Override|Geburtstag|Eine Option wählen|Persönliche Modifikatoren|Abweichung|Risiko|Elite-Risiko|Purpurroter Archon-Splitter|Bernsteinfarbener Archon-Splitter|Azurblauer Archon-Splitter|Schilde und Überschilde sind auf 500 begrenzt.",
  "it": "Inverno|Primavera|Estate|Autunno|Da fare|Gran premio!|Override Hex|Compleanno|Scegli un’opzione|Modificatori personali|Deviazione|Rischio|Rischio élite|Frammento Archon Cremisi|Frammento Archon Ambra|Frammento Archon Azzurro|Scudi e Sovrascudi hanno un limite di 500.",
  "pl": "Zima|Wiosna|Lato|Jesień|Zadanie|Wielka nagroda!|Wzmocnienie Hex|Urodziny|Wybierz jedną opcję|Modyfikatory osobiste|Odchylenie|Ryzyko|Ryzyko elitarne|Karmazynowy Odłamek Archona|Bursztynowy Odłamek Archona|Lazurowy Odłamek Archona|Tarcze i nadtarcze są ograniczone do 500.",
  "zh": "冬季|春季|夏季|秋季|待办事项|大奖！|六人组覆写|生日|任选一项|个人调整项|偏差|风险|精英风险|赤红源力石|琥珀源力石|蔚蓝源力石|护盾和过载护盾的上限为 500。",
  "ja": "冬|春|夏|秋|やること|大賞！|ヘックスオーバーライド|誕生日|1つ選択|個人モディファイア|偏差|リスク|エリートリスク|真紅のアルコンの欠片|琥珀のアルコンの欠片|蒼天のアルコンの欠片|シールドとオーバーシールドの上限は500。",
  "ar": "الشتاء|الربيع|الصيف|الخريف|مهمة|جائزة كبرى!|تعزيز الهيكس|عيد ميلاد|اختر واحدًا|المعدّلات الشخصية|انحراف|خطر|خطر النخبة|شظية أركون قرمزية|شظية أركون كهرمانية|شظية أركون زرقاء|الحد الأقصى للدروع والدروع الإضافية هو 500."
};
  const rows={
  "en": "Live Dashboard|See active missions, world cycles, favorite rotations and weekly progress in one place.|World cycles|Void Fissures|Arbitration|Bounties|Weekly progress|Favorites|The Circuit|Vendors|Sortie|Archon Hunt|Steel Path Incursions|News|Alerts & events|Invasions|Deep Archimedea|Temporal Archimedea|Nightwave|1999 calendar|Customize|Done|Drag to reorder. Uncheck a panel to hide it.|Reset layout|Move up|Move down|Show more|Show less|Daily reset|Weekly reset|Updating…|Updated|Last known data|Some feeds unavailable|Nothing active|No active favorites|Starts|Ends|Refresh|Search Pulses|Purchased|Day|Night|Warm|Cold|Anger|Fear|Joy|Envy|Sorrow|Next|Now|Unavailable|Open|Offers",
  "es": "Panel en vivo|Consulta misiones activas, ciclos, rotaciones favoritas y progreso semanal.|Ciclos del mundo|Fisuras del Vacío|Arbitraje|Contratos|Progreso semanal|Favoritos|El Circuito|Vendedores|Incursión|Cacería de Arconte|Incursiones del Camino de Acero|Noticias|Alertas y eventos|Invasiones|Arquímedea Profunda|Arquímedea Temporal|Onda Nocturna|Calendario de 1999|Personalizar|Listo|Arrastra para ordenar. Desmarca un panel para ocultarlo.|Restablecer diseño|Subir|Bajar|Ver más|Ver menos|Reinicio diario|Reinicio semanal|Actualizando…|Actualizado|Últimos datos conocidos|Faltan algunos datos|Nada activo|Sin favoritos activos|Comienza|Termina|Actualizar|Pulsos de búsqueda|Comprado|Día|Noche|Cálido|Frío|Ira|Miedo|Alegría|Envidia|Tristeza|Siguiente|Ahora|No disponible|Abrir|Ofertas",
  "pt": "Painel ao vivo|Confira missões ativas, ciclos, rotações favoritas e progresso semanal.|Ciclos do mundo|Fissuras do Void|Arbitragem|Contratos|Progresso semanal|Favoritos|O Circuito|Vendedores|Incursão|Caçada ao Arconte|Incursões do Caminho de Aço|Notícias|Alertas e eventos|Invasões|Arquimédia Profunda|Arquimédia Temporal|Nightwave|Calendário de 1999|Personalizar|Pronto|Arraste para reordenar. Desmarque para ocultar um painel.|Restaurar layout|Mover para cima|Mover para baixo|Ver mais|Ver menos|Reinício diário|Reinício semanal|Atualizando…|Atualizado|Últimos dados conhecidos|Alguns dados indisponíveis|Nada ativo|Sem favoritos ativos|Início|Fim|Atualizar|Pulsos de busca|Comprado|Dia|Noite|Quente|Frio|Raiva|Medo|Alegria|Inveja|Tristeza|Próximo|Agora|Indisponível|Abrir|Ofertas",
  "fr": "Tableau de bord en direct|Consultez les missions, les cycles, vos rotations favorites et votre progression hebdomadaire.|Cycles du monde|Fissures du Néant|Arbitrage|Mises à prix|Progression hebdomadaire|Favoris|Le Circuit|Marchands|Sortie|Chasse à l’Archonte|Incursions de la Route de l’Acier|Actualités|Alertes et événements|Invasions|Archimédée profonde|Archimédée temporelle|Ondes Nocturnes|Calendrier 1999|Personnaliser|Terminé|Faites glisser pour réorganiser. Décochez pour masquer un panneau.|Réinitialiser la disposition|Monter|Descendre|Voir plus|Voir moins|Réinitialisation quotidienne|Réinitialisation hebdomadaire|Actualisation…|Mis à jour|Dernières données connues|Données partielles|Aucune activité|Aucun favori actif|Début|Fin|Actualiser|Impulsions de recherche|Acheté|Jour|Nuit|Chaud|Froid|Colère|Peur|Joie|Envie|Tristesse|Suivant|Maintenant|Indisponible|Ouvrir|Offres",
  "ru": "Сводка в реальном времени|Активные миссии, циклы, избранные ротации и прогресс недели.|Циклы мира|Разломы Бездны|Арбитраж|Заказы|Прогресс недели|Избранное|Цепь|Торговцы|Вылазка|Охота на Архонта|Вторжения Стального Пути|Новости|Тревоги и события|Вторжения|Глубинная Архимедея|Темпоральная Архимедея|Ночная Волна|Календарь 1999|Настроить|Готово|Перетащите для сортировки. Снимите отметку, чтобы скрыть панель.|Сбросить расположение|Выше|Ниже|Показать больше|Свернуть|Ежедневный сброс|Еженедельный сброс|Обновление…|Обновлено|Последние данные|Часть данных недоступна|Нет активных заданий|Нет активных избранных|Начало|Конец|Обновить|Поисковые импульсы|Куплено|День|Ночь|Тепло|Холод|Гнев|Страх|Радость|Зависть|Печаль|Далее|Сейчас|Недоступно|Открыть|Предложения",
  "de": "Live-Übersicht|Aktive Missionen, Zyklen, Lieblingsrotationen und Wochenfortschritt im Überblick.|Weltzyklen|Void-Risse|Schiedsgericht|Aufträge|Wochenfortschritt|Favoriten|Der Zirkel|Händler|Einsatz|Archon-Jagd|Stählerner Pfad – Überfälle|Neuigkeiten|Alarmierungen und Events|Invasionen|Tiefe Archimedea|Temporale Archimedea|Nightwave|Kalender 1999|Anpassen|Fertig|Zum Sortieren ziehen. Häkchen entfernen, um einen Bereich auszublenden.|Layout zurücksetzen|Nach oben|Nach unten|Mehr anzeigen|Weniger anzeigen|Täglicher Reset|Wöchentlicher Reset|Aktualisierung…|Aktualisiert|Letzte bekannte Daten|Einige Daten fehlen|Nichts aktiv|Keine aktiven Favoriten|Beginn|Ende|Aktualisieren|Suchimpulse|Gekauft|Tag|Nacht|Warm|Kalt|Wut|Angst|Freude|Neid|Trauer|Als Nächstes|Jetzt|Nicht verfügbar|Öffnen|Angebote",
  "it": "Pannello in tempo reale|Consulta missioni attive, cicli, rotazioni preferite e progressi settimanali.|Cicli del mondo|Fratture Void|Arbitrato|Taglie|Progressi settimanali|Preferiti|Il Circuito|Mercanti|Sortita|Caccia all’Arconte|Incursioni del Sentiero d’Acciaio|Novità|Allerte ed eventi|Invasioni|Archimedea Profonda|Archimedea Temporale|Nightwave|Calendario 1999|Personalizza|Fatto|Trascina per riordinare. Deseleziona un pannello per nasconderlo.|Ripristina disposizione|Sposta su|Sposta giù|Mostra altro|Mostra meno|Reset giornaliero|Reset settimanale|Aggiornamento…|Aggiornato|Ultimi dati noti|Alcuni dati non disponibili|Nessuna attività|Nessun preferito attivo|Inizio|Fine|Aggiorna|Impulsi di ricerca|Acquistato|Giorno|Notte|Caldo|Freddo|Rabbia|Paura|Gioia|Invidia|Tristezza|Prossimo|Ora|Non disponibile|Apri|Offerte",
  "pl": "Panel na żywo|Aktywne misje, cykle świata, ulubione rotacje i postępy tygodnia.|Cykle świata|Szczeliny Pustki|Arbitraż|Zlecenia|Postęp tygodniowy|Ulubione|Obwód|Sprzedawcy|Wypad|Polowanie na Archona|Najazdy Stalowego Szlaku|Aktualności|Alarmy i wydarzenia|Inwazje|Głęboka Archimedea|Temporalna Archimedea|Gwiezdny Szlak|Kalendarz 1999|Dostosuj|Gotowe|Przeciągnij, aby zmienić kolejność. Odznacz panel, aby go ukryć.|Przywróć układ|W górę|W dół|Więcej|Mniej|Reset dzienny|Reset tygodniowy|Aktualizowanie…|Zaktualizowano|Ostatnie dane|Niektóre dane są niedostępne|Brak aktywności|Brak aktywnych ulubionych|Początek|Koniec|Odśwież|Impulsy poszukiwawcze|Kupiono|Dzień|Noc|Ciepło|Zimno|Gniew|Strach|Radość|Zazdrość|Smutek|Dalej|Teraz|Niedostępne|Otwórz|Oferty",
  "zh": "实时总览|查看当前任务、世界周期、收藏轮换和每周进度。|世界周期|虚空裂缝|仲裁|赏金任务|每周进度|收藏|无尽回廊|商人|突击|执刑官猎杀|钢铁之路侵袭|新闻|警报与活动|入侵|深层科研|时光科研|午夜电波|1999 日历|自定义|完成|拖动排序，取消勾选可隐藏面板。|重置布局|上移|下移|显示更多|收起|每日重置|每周重置|正在更新…|已更新|上次数据|部分数据不可用|暂无活动|暂无活跃收藏|开始|结束|刷新|搜索脉冲|已购买|白天|夜晚|温暖|寒冷|愤怒|恐惧|喜悦|嫉妒|悲伤|下一个|当前|不可用|打开|商品",
  "ja": "ライブダッシュボード|開催中のミッション、世界の周期、お気に入りのローテーション、週間の進捗をまとめて確認。|世界の周期|Void亀裂|仲裁|依頼|週間進捗|お気に入り|サーキット|商人|ソーティー|アルコン討伐戦|鋼の道のり侵略|ニュース|アラートとイベント|侵略|深淵アルキメデア|次元アルキメデア|Nightwave|1999 カレンダー|カスタマイズ|完了|ドラッグで並べ替え、チェックを外して非表示にします。|配置をリセット|上へ|下へ|もっと見る|閉じる|デイリーリセット|週間リセット|更新中…|更新済み|前回のデータ|一部のデータを取得できません|開催なし|有効なお気に入りなし|開始|終了|更新|捜索パルス|購入済み|昼|夜|温暖|寒冷|激怒|恐怖|喜び|嫉妬|悲しみ|次|現在|データなし|開く|商品",
  "ar": "لوحة المتابعة المباشرة|تابع المهام النشطة ودورات العالم والتناوبات المفضلة والتقدم الأسبوعي.|دورات العالم|شقوق الفويد|التحكيم|المكافآت|التقدم الأسبوعي|المفضلة|الدائرة|التجار|الطلعة|صيد الأركون|توغلات المسار الفولاذي|الأخبار|التنبيهات والفعاليات|الغزوات|أرخميديا العميقة|أرخميديا الزمنية|نايت ويف|تقويم 1999|تخصيص|تم|اسحب لإعادة الترتيب وأزل العلامة لإخفاء اللوحة.|إعادة ضبط الترتيب|تحريك لأعلى|تحريك لأسفل|عرض المزيد|عرض أقل|إعادة الضبط اليومية|إعادة الضبط الأسبوعية|جار التحديث…|آخر تحديث|آخر بيانات معروفة|بعض البيانات غير متاحة|لا يوجد نشاط|لا توجد مفضلات نشطة|البدء|النهاية|تحديث|نبضات البحث|تم الشراء|نهار|ليل|دافئ|بارد|غضب|خوف|فرح|حسد|حزن|التالي|الآن|غير متاح|فتح|العروض"
};
  const cycleStatus={"en":["Waiting for cycle data","Estimated from last known cycle"],"es":["Esperando datos del ciclo","Estimación del último ciclo conocido"],"pt":["Aguardando dados do ciclo","Estimativa pelo último ciclo conhecido"],"fr":["En attente du cycle","Estimation du dernier cycle connu"],"de":["Warte auf Zyklusdaten","Schätzung anhand des letzten bekannten Zyklus"],"it":["In attesa del ciclo","Stima dall’ultimo ciclo noto"],"pl":["Oczekiwanie na dane cyklu","Szacunek z ostatniego znanego cyklu"],"ru":["Ожидание данных цикла","Расчёт по последнему известному циклу"],"zh":["等待周期数据","根据上次已知周期估算"],"ja":["周期データ待ち","前回の周期から推定"],"ar":["بانتظار بيانات الدورة","تقدير من آخر دورة معروفة"]};
  return Object.fromEntries(Object.entries(rows).map(([lang,row])=>{
    const values=intro[lang].concat((details[lang]+'|'+row+'|'+tiers[lang]+'|'+arbitration[lang]).split('|'));
    if(values.length!==keys.length)throw Error('Dashboard language '+lang);
    const [cycleWaiting,cycleEstimate]=cycleStatus[lang];
    return [lang,{...Object.fromEntries(keys.map((key,i)=>[key,values[i]])),cycleWaiting,cycleEstimate}];
  }));
})();

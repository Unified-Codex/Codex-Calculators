// This standalone guest page has no session, account bridge, service calls or analytics.
(()=>{
  'use strict';
  if(window!==top)return;
  const $=id=>document.getElementById(id);
  const root=document.documentElement;
  const store=window.codexMoveStore;
  const playerKey='codex-invigorations-v1';

  // Each language keeps related strings together. Group sizes are checked before use.
  const groups=[
    'title|play|send|export|import|include|arrival|receive|original',
    'intro|guide|file|fileInfo',
    'review|choose|apply|cancel|keep|replace|new|same|expired|conflict',
    'monday|friday|audioNote',
    'undo|undoInfo|backup|backupInfo',
    'help|install|audio|alerts|open',
    'waiting|sent|exported|unchanged|cancelled|restored|recovered|undone|damagedSend|partialPrompt|partialDone',
    'INVALID|DAMAGED|STORAGE|STALE|CONFLICT|VERIFY|EMPTY|BLOCKED|HOST'
  ];
  const translations={
    ru:[
      "Гостевые сохранения|Открыть инструменты как гость|Перенести в Unified Tools|Экспорт файла|Импорт файла|Включить моё имя и данные усиления|Восстановите гостевые сохранения со старого сайта. Проверьте каждую категорию и при необходимости отмените перенос до внесения изменений. Данные аккаунта и входа хранятся отдельно.|Импортируйте гостевой файл здесь. Если копия на другом устройстве, сначала экспортируйте её там. Выбор имени относится к экспорту. Не передавайте файл другим.|Получить файл со старого сайта",
      "Скопируйте сохранённые моды Разлома, избранное, планы, текущий прогресс и настройки. Оригинал останется здесь. Данные аккаунта, вход, звуки и разрешения на уведомления хранятся отдельно.|Откройте Unified Tools в новой вкладке. Проверьте копию там, затем подтвердите перенос или отмените его.|Перенос файлом|Если окно заблокировано, вы меняете устройство или используете установленное приложение, экспортируйте файл здесь и импортируйте в новом приложении. Не передавайте файл другим.",
      "Проверьте гостевые сохранения|Выберите действие для каждого расхождения. Замена затрагивает всю категорию. Сначала закройте остальные вкладки инструментов. Сайт хранит одну локальную копию до следующего импорта.|Применить|Отмена|Оставить текущее|Взять из копии|Новое|Совпадает|Устарело · пропуск|Отличается",
      "Прогресс понедельника сброшен.|Прогресс пятницы сброшен.|Добавьте звук заново в разделе Разрывов.",
      "Отменить последний импорт|Восстановите затронутые элементы здесь. При изменениях после импорта восстановление остановится.|Скачать прежние данные|Только ранее сохранённые элементы. Файл может содержать имя игрока. Храните его в тайне.",
      "iPhone, свои звуки и уведомления|Откройте Unified Tools в Safari. Нажмите «Поделиться», затем «На экран Домой». Включите «Открывать как веб-приложение», если доступно. Откройте новый значок и импортируйте там файл. Сохраните старое приложение до проверки данных и уведомлений.|Загрузите исходный звуковой файл снова в разделе Разрывов.|В каждом трекере откройте «Уведомления при закрытом приложении» и включите их на этом устройстве. Проверьте новые уведомления и выберите «Остановить уведомления здесь» на старом сайте, чтобы избежать повторов. Другие устройства останутся активны.|Открыть Unified Tools",
      "Открываем другой сайт…|Проверьте копию в Unified Tools. Оригинал остался здесь.|Файл готов. Импортируйте на другом сайте.|Без изменений. Сохранения в порядке.|Отменено без изменений.|Проверено после открытия. Восстановлены следующие гостевые данные.|Прерванный импорт отменён. Можно повторить.|Импорт отменён. Прежние данные восстановлены.|Часть сохранений не читается. При экспорте файла можно пропустить их.|Экспортировать файл без указанных ниже нечитаемых категорий? Оригиналы останутся здесь.|Неполный файл готов. Пропущены указанные категории.",
      "Неверный или неподдерживаемый файл. Экспортируйте новую копию.|Не удалось прочитать часть данных. Проверьте исходные инструменты.|Проверьте доступ и свободное место в хранилище. Повторите попытку. Сохраните оригинал.|Данные изменились. Экспортируйте текущую копию перед новой попыткой.|Выберите действие для каждого расхождения.|Копия не подтверждена. Проверьте сохранения или отмените импорт.|Нет данных для экспорта.|Не удалось связать вкладки. Разрешите всплывающие окна и повторите или используйте файл.|Откройте перенос гостевых данных в меню инструментов поддерживаемого сайта.",
      "Тема|Тема вручную|Язык|Часовой пояс|Начальный инструмент|Знакомство с панелью|Скрытые инструменты|Порядок инструментов|Разделы панели|Недельный прогресс|Скрытые недельные задачи|Покупка наград Стального Пути|Режим Цепи|Список желаний Цепи|Сохранённые моды Разлома|Настройки реликвий|Настройки снаряжения|Избранное и планы Арбитражей|Фильтры Арбитражей|Цвета Арбитражей|Избранные заказы|Скрытые доски|Звуки заказов|Избранные Разрывы|Подсказка об аккаунте|Подсказка об отправке мода Разлома|Имя и данные усиления"
    ],
    zh:[
      "访客存档|以访客身份打开工具|迁移到 Unified Tools|导出文件|导入文件|包含我的振奋玩家名及输入内容|恢复旧站点的访客存档。可在应用更改前逐项核对或取消。账号存档和登录信息单独保留。|在这里导入访客文件。如果存档在另一设备，请先在该设备上导出。下方的玩家名选项仅用于导出。请妥善保管文件。|从旧站点获取文件",
      "复制已保存的裂罅、收藏、计划、当前进度和设置。原始存档保留在这里。账号存档、登录信息、音频文件和通知权限单独保留。|在新标签页中打开 Unified Tools。在那里检查副本，然后应用或取消。|使用文件迁移|如果弹窗被阻止，或要迁移至其他设备或已安装的应用，请在这里导出文件，再在目标应用中导入。请妥善保管文件。",
      "核对访客存档|请选择每项差异的处理方式。替换会覆盖整个类别。请先关闭其他工具标签页。此站点会在本地保留一份备份，直至下次导入。|应用更改|取消|保留此处数据|使用导入数据|新增|相同|已过期，跳过|不同",
      "周一进度已重置。|周五进度已重置。|请在裂缝中重新添加音频文件。",
      "撤销上次导入|在此站点还原受影响的项目。如果导入后修改过这些项目，将停止还原。|下载原有项目|仅包含之前保存的项目。文件可能含玩家名，请妥善保管。",
      "iPhone、自定义音效和通知|在 Safari 中打开 Unified Tools。轻点“分享”，再选“添加到主屏幕”。如有“作为网页 App 打开”，请启用。通过新图标打开并导入文件。核对存档和通知后再移除旧应用。|如使用自定义音效，请在裂缝中重新上传原始音频文件。|在每个追踪器中打开“关闭后通知”，并为此设备启用通知。确认新通知正常后，在旧站点选择“停止此处的通知”以免重复。其他设备不受影响。|打开 Unified Tools",
      "正在打开另一站点…|请在 Unified Tools 核对副本。原始存档仍在这里。|文件已就绪。请在另一站点导入。|没有更改。当前存档完好。|已取消，未做更改。|重新打开后已核验。已恢复以下访客存档。|已撤销中断的导入，可重试。|已撤销上次导入，原有项目已恢复。|部分存档无法读取。导出文件时可以选择跳过这些项目。|要导出部分文件，跳过下列无法读取的类别吗？原始存档会留在这里。|已准备好部分文件。以下类别未导出。",
      "文件无效或不受支持。请重新导出。|部分本地存档无法读取。请在原有工具中检查。|请检查存储权限和可用空间后重试。请保留原始存档。|存档已更改。请先导出当前副本再重试。|请为每项差异选择一个选项。|无法核验副本。请检查存档或撤销导入。|没有可导出的受支持存档。|无法连接两个标签页。请允许弹窗并重试，或使用文件。|请从支持的站点工具菜单打开访客迁移页。",
      "主题|手动主题|语言|时区|默认工具|仪表板介绍|隐藏工具|工具顺序|仪表板面板|每周进度|隐藏的每周任务|钢铁之路荣誉购买记录|回路模式|回路愿望单|已保存的裂罅|遗物设置|配置设置|仲裁收藏和计划|仲裁筛选|仲裁颜色|赏金收藏|隐藏的任务板|赏金音效|裂缝收藏|账号提示|裂罅分享提示|振奋玩家名及输入内容"
    ],
    ja:[
      "ゲストの保存データ|ゲストとしてツールを開く|Unified Tools に移行|ファイルを書き出す|ファイルを読み込む|活性化のプレイヤー名と入力内容を含める|旧サイトのゲストデータを復元します。各項目を確認し、変更前にキャンセルできます。アカウントのデータとログイン情報は別に管理されます。|ここでゲストのファイルを読み込みます。別の端末にデータがある場合は、先にそちらで書き出してください。名前の設定は書き出し用です。ファイルは非公開で保管してください。|旧サイトからファイルを取得",
      "保存済みの Riven、お気に入り、予定、現在の進捗と設定をコピーします。元のデータはここに残ります。アカウントの保存データ、ログイン情報、音声ファイル、通知の許可は別に管理されます。|新しいタブで Unified Tools を開きます。そちらでコピーを確認し、適用またはキャンセルしてください。|ファイルで移行|ポップアップがブロックされた場合や別の端末、インストール済みアプリに移す場合は、ここで書き出し、移行先で読み込みます。ファイルは非公開で保管してください。",
      "ゲストの保存データを確認|違いごとに選択してください。置き換えは項目全体に適用されます。先に他のツールのタブを閉じてください。このサイトは次の読み込みまで端末にバックアップを 1 件保存します。|変更を適用|キャンセル|現在の内容を保持|コピーを使用|新規|同じ|期限切れのため除外|相違あり",
      "月曜の進捗はリセットされました。|金曜の進捗はリセットされました。|亀裂で音声ファイルを再度追加してください。",
      "前回の読み込みを取り消す|このサイトで対象項目を元に戻します。読み込み後に編集された場合は復元を中止します。|以前の項目をダウンロード|以前保存されていた項目のみを含みます。プレイヤー名が含まれる場合があるため、非公開で保管してください。",
      "iPhone、カスタム音声、通知|Safari で Unified Tools を開き、「共有」から「ホーム画面に追加」を選択します。「Webアプリとして開く」があれば有効にします。新しいアイコンから開き、ファイルを読み込んでください。保存データと通知を確認するまで古いアプリは残してください。|カスタム音声は、亀裂で元の音声ファイルを再度アップロードしてください。|各トラッカーで「終了中の通知」を開き、この端末で有効にしてください。新しい通知を確認したら、重複を防ぐため旧サイトの「ここでの通知を停止」を選択してください。他の端末には影響しません。|Unified Tools を開く",
      "移行先を開いています…|Unified Tools でコピーを確認してください。元のデータはここに残っています。|ファイルの準備ができました。移行先で読み込んでください。|変更はありません。現在のデータを維持しました。|キャンセルしました。変更はありません。|再度開いて確認しました。次のゲストデータを復元しました。|中断した読み込みを取り消しました。再度お試しください。|前回の読み込みを取り消し、以前の項目に戻しました。|一部のデータを読み取れません。ファイルの書き出し時に除外するかを選べます。|以下の読み取れない項目を除いてファイルを書き出しますか？元のデータはここに残ります。|一部のデータを書き出しました。以下の項目は除外されました。",
      "無効または未対応のファイルです。もう一度書き出してください。|一部の保存データを読み取れません。元のツールで確認してください。|保存権限と空き容量を確認し、もう一度お試しください。元のデータは残してください。|保存データが変わりました。現在のデータを書き出してから再度お試しください。|違いごとに選択してください。|コピーを確認できません。保存データを調べるか読み込みを取り消してください。|書き出せる保存データがありません。|タブを接続できません。ポップアップを許可して再度試すか、ファイルを使ってください。|対応サイトのツールメニューからゲスト移行ページを開いてください。",
      "テーマ|手動テーマ|言語|タイムゾーン|既定のツール|ダッシュボード紹介|非表示のツール|ツールの順番|ダッシュボードのパネル|週間進捗|非表示の週間タスク|鋼の道のりの栄誉の購入|サーキットモード|サーキットの希望リスト|保存済み Riven|レリック設定|装備設定|仲裁のお気に入りと予定|仲裁フィルター|仲裁の色|依頼のお気に入り|非表示のボード|依頼の音声|亀裂のお気に入り|アカウントのヒント|Riven 共有のヒント|活性化の名前と入力内容"
    ],
    ar:[
      "محفوظات الضيف|فتح الأدوات كضيف|النقل إلى Unified Tools|تصدير ملف|استيراد ملف|تضمين اسمي ومدخلات التنشيط|استعد محفوظات الضيف من الموقع الأصلي. يمكنك مراجعة كل فئة والإلغاء قبل تغيير أي شيء. تظل محفوظات الحساب وبيانات الدخول منفصلة.|استورد ملف الضيف هنا. إذا كانت النسخة على جهاز آخر فصدّرها من هناك أولاً. خيار الاسم أدناه يخص التصدير. احتفظ بالملف لنفسك.|الحصول على الملف من الموقع الأصلي",
      "انسخ تعديلات ريفن المحفوظة والمفضلات والخطط والتقدم الحالي والإعدادات. تبقى النسخة الأصلية هنا. تظل محفوظات الحساب وبيانات الدخول والأصوات وأذونات التنبيهات منفصلة.|افتح Unified Tools في علامة تبويب جديدة. راجع النسخة هناك ثم طبّق التغييرات أو ألغها.|النقل بملف|إذا حُظرت النافذة أو كنت تنتقل إلى جهاز آخر أو تطبيق مثبّت، صدّر الملف هنا واستورده في التطبيق الجديد. احتفظ به لنفسك.",
      "مراجعة محفوظات الضيف|اختر لكل اختلاف. يشمل الاستبدال الفئة بأكملها. أغلق علامات تبويب الأدوات الأخرى أولاً. يحتفظ هذا الموقع بنسخة احتياطية محلية حتى الاستيراد التالي.|تطبيق التغييرات|إلغاء|الاحتفاظ بالحالي|استخدام الوارد|جديد|مطابق|منتهي الصلاحية · تم تخطيه|مختلف",
      "أُعيد ضبط تقدم الاثنين.|أُعيد ضبط تقدم الجمعة.|أضف ملف الصوت مجدداً في الشقوق.",
      "التراجع عن آخر استيراد|استعد العناصر المتأثرة في هذا الموقع. تتوقف الاستعادة إن عدّلتها بعد الاستيراد.|تنزيل العناصر السابقة|يشمل العناصر المحفوظة سابقاً فقط. قد يحتوي الملف على اسم اللاعب. احتفظ به لنفسك.",
      "آيفون والأصوات المخصصة والتنبيهات|افتح Unified Tools في سفاري. اضغط على مشاركة ثم إضافة إلى الشاشة الرئيسية وفعّل فتح كتطبيق ويب إن ظهر. افتح الأيقونة الجديدة واستورد الملف هناك. احتفظ بالتطبيق القديم حتى تتحقق من المحفوظات والتنبيهات.|للأصوات المخصصة، أعد رفع ملف الصوت الأصلي في الشقوق.|في كل متتبّع افتح التنبيهات أثناء الإغلاق وفعّلها على هذا الجهاز. بعد التحقق من التنبيهات الجديدة، اختر إيقاف التنبيهات هنا على الموقع القديم لتفادي التكرار. تبقى الأجهزة الأخرى مفعّلة.|فتح Unified Tools",
      "جارٍ فتح الموقع الآخر…|راجع النسخة على Unified Tools. بقيت النسخة الأصلية هنا.|الملف جاهز. استورده في الموقع الآخر.|لم يتغير شيء. محفوظاتك سليمة.|تم الإلغاء دون تغييرات.|تم التحقق بعد إعادة الفتح. استُعيدت محفوظات الضيف التالية.|تم التراجع عن الاستيراد المنقطع. يمكنك المحاولة مجدداً.|تم التراجع عن آخر استيراد واستعادة العناصر السابقة.|بعض المحفوظات غير مقروءة. عند تصدير ملف يمكنك اختيار تخطيها.|هل تريد تصدير ملف جزئي دون الفئات غير المقروءة أدناه؟ ستبقى المحفوظات الأصلية هنا.|الملف الجزئي جاهز. استُبعدت هذه الفئات.",
      "الملف تالف أو غير مدعوم. صدّر نسخة جديدة.|تعذرت قراءة بعض المحفوظات. راجع الأدوات الأصلية.|تحقق من إذن التخزين والمساحة المتوفرة ثم أعد المحاولة. احتفظ بالأصل.|تغيرت المحفوظات. صدّر النسخة الحالية قبل المحاولة مجدداً.|اختر خياراً لكل اختلاف.|تعذر التحقق من النسخة. راجع المحفوظات أو تراجع عن الاستيراد.|لا توجد محفوظات مدعومة للتصدير.|تعذر ربط علامتي التبويب. اسمح بالنوافذ المنبثقة وحاول مجدداً أو استخدم ملفاً.|افتح صفحة نقل الضيف من قائمة الأدوات على موقع مدعوم.",
      "السمة|السمة اليدوية|اللغة|المنطقة الزمنية|الأداة الافتراضية|مقدمة لوحة المعلومات|الأدوات المخفية|ترتيب الأدوات|أقسام اللوحة|التقدم الأسبوعي|المهام الأسبوعية المخفية|مشتريات تكريمات المسار الفولاذي|وضع الدائرة|أمنيات الدائرة|تعديلات ريفن المحفوظة|إعدادات الآثار|إعدادات العتاد|مفضلات وخطط التحكيم|مرشحات التحكيم|ألوان التحكيم|المكافآت المفضلة|اللوحات المخفية|صوت المكافآت|الشقوق المفضلة|تلميح الحساب|تلميح مشاركة ريفن|اسم التنشيط ومدخلاته"
    ],
    de:[
      "Gastspeicherstände|Tools als Gast öffnen|Zu Unified Tools wechseln|Datei exportieren|Datei importieren|Meinen Namen und meine Angaben zur Kräftigung übernehmen|Übernimm Gastspeicherstände von der bisherigen Website. Prüfe jede Kategorie und brich vor jeder Änderung ab, wenn du möchtest. Kontodaten und Anmeldung bleiben getrennt.|Importiere hier eine Gastdatei. Exportiere Daten eines anderen Geräts zuerst dort. Die Namensoption gilt für den Export. Bewahre die Datei privat auf.|Datei von der bisherigen Website holen",
      "Kopiere gespeicherte Rivens, Favoriten, Pläne, aktuellen Fortschritt und Einstellungen. Das Original bleibt hier. Kontodaten, Anmeldedaten, Töne und Benachrichtigungsrechte bleiben getrennt.|Öffne Unified Tools in einem neuen Tab. Prüfe dort die Kopie und bestätige oder brich ab.|Datei verwenden|Bei blockierten Pop-ups, einem anderen Gerät oder einer installierten App hier exportieren und in der Ziel-App importieren. Bewahre die Datei privat auf.",
      "Gastspeicherstände prüfen|Entscheide bei jedem Unterschied. Ein Austausch betrifft die ganze Kategorie. Schließe zuerst andere Tool-Tabs. Diese Website behält bis zum nächsten Import eine lokale Sicherung.|Änderungen übernehmen|Abbrechen|Hier behalten|Kopie verwenden|Neu|Gleich|Abgelaufen · übersprungen|Abweichend",
      "Der Montagsfortschritt wurde zurückgesetzt.|Der Freitagsfortschritt wurde zurückgesetzt.|Füge deine Audiodatei unter Risse erneut hinzu.",
      "Letzten Import rückgängig machen|Betroffene Einträge hier wiederherstellen. Bei Änderungen seit dem Import wird die Wiederherstellung gestoppt.|Frühere Einträge herunterladen|Enthält nur zuvor gespeicherte Einträge. Die Datei kann einen Spielernamen enthalten. Bewahre sie privat auf.",
      "iPhone, eigene Töne und Meldungen|Öffne Unified Tools in Safari. Tippe auf Teilen, dann auf Zum Home-Bildschirm. Aktiviere Als Web-App öffnen, falls angezeigt. Öffne das neue Symbol und importiere dort die Datei. Behalte die alte App, bis Daten und Meldungen geprüft sind.|Lade deine ursprüngliche Audiodatei unter Risse erneut hoch.|Aktiviere in jedem Tracker unter Benachrichtigungen bei geschlossener App die Meldungen für dieses Gerät. Prüfe die neuen Meldungen und wähle dann auf der alten Website Meldungen hier stoppen, um Doppelungen zu vermeiden. Andere Geräte bleiben aktiv.|Unified Tools öffnen",
      "Die andere Website wird geöffnet…|Prüfe die Kopie auf Unified Tools. Das Original bleibt hier.|Datei bereit. Importiere sie auf der anderen Website.|Keine Änderung. Deine Speicherstände sind intakt.|Abgebrochen. Keine Änderungen.|Nach erneutem Öffnen geprüft. Diese Gastspeicherstände wurden wiederhergestellt.|Unterbrochener Import rückgängig gemacht. Du kannst es erneut versuchen.|Import rückgängig gemacht. Die früheren Einträge sind wieder da.|Einige Daten sind unlesbar. Beim Dateiexport kannst du sie überspringen.|Eine Teildatei ohne die unten aufgeführten unlesbaren Kategorien exportieren? Die Originale bleiben hier.|Teildatei bereit. Diese Kategorien fehlen.",
      "Ungültige oder nicht unterstützte Datei. Exportiere eine neue Kopie.|Einige lokale Daten sind unlesbar. Prüfe die ursprünglichen Tools.|Prüfe Speicherzugriff und freien Platz und versuche es erneut. Behalte das Original.|Daten geändert. Exportiere vor dem nächsten Versuch den aktuellen Stand.|Wähle für jeden Unterschied eine Option.|Kopie nicht bestätigt. Prüfe deine Daten oder mache den Import rückgängig.|Keine passenden Daten zum Exportieren.|Keine Verbindung zwischen den Tabs. Erlaube Pop-ups und versuche es erneut oder nutze eine Datei.|Öffne den Gastumzug im Toolmenü einer unterstützten Website.",
      "Design|Manuelles Design|Sprache|Zeitzone|Standardtool|Dashboard-Einführung|Ausgeblendete Tools|Toolreihenfolge|Dashboard-Bereiche|Wochenfortschritt|Verborgene Wochenaufgaben|Einkauf bei Stahlpfad-Ehrungen|Zirkelmodus|Zirkel-Wunschliste|Gespeicherte Rivens|Relikteinstellungen|Ausrüstungseinstellungen|Schiedsgericht-Favoriten und Pläne|Schiedsgericht-Filter|Schiedsgericht-Farben|Auftragsfavoriten|Verborgene Tafeln|Auftragstöne|Rissfavoriten|Kontohinweis|Hinweis zum Teilen von Rivens|Name und Angaben zur Kräftigung"
    ],
    it:[
      "Salvataggi ospite|Apri gli strumenti come ospite|Passa a Unified Tools|Esporta file|Importa file|Includi il mio nome e i dati del Rinvigorimento|Ripristina i salvataggi ospite del vecchio sito. Puoi controllare ogni categoria e annullare prima di qualsiasi modifica. I dati dell’account e l’accesso restano separati.|Importa qui il file ospite. Se la copia è su un altro dispositivo, esportala prima da lì. L’opzione del nome riguarda le esportazioni. Tieni il file privato.|Ottieni un file dal vecchio sito",
      "Copia Riven salvati, preferiti, piani, progressi attuali e impostazioni. L’originale resta qui. Salvataggi dell’account, credenziali, suoni e autorizzazioni per gli avvisi restano separati.|Apri Unified Tools in una nuova scheda. Controlla la copia, poi conferma o annulla.|Usa un file|Se il popup è bloccato, cambi dispositivo o usi un’app installata, esporta qui e importa il file nell’app di destinazione. Tieni il file privato.",
      "Verifica i salvataggi ospite|Scegli per ogni differenza. La sostituzione riguarda l’intera categoria. Prima chiudi le altre schede degli strumenti. Il sito conserva una copia locale fino alla prossima importazione.|Applica cambiamenti|Annulla|Mantieni qui|Usa la copia|Nuovo|Uguale|Scaduto · ignorato|Diverso",
      "Progressi del lunedì azzerati.|Progressi del venerdì azzerati.|Aggiungi di nuovo il suono in Fratture.",
      "Annulla ultima importazione|Ripristina qui gli elementi interessati. Se li hai modificati dopo l’importazione, il ripristino si ferma.|Scarica elementi precedenti|Include solo elementi salvati in precedenza. Il file può contenere il nome del giocatore. Tienilo privato.",
      "iPhone, suoni personalizzati e avvisi|Apri Unified Tools in Safari. Tocca Condividi, poi Aggiungi alla schermata Home. Attiva Apri come app web se disponibile. Apri la nuova icona e importa lì il file. Conserva la vecchia app finché non hai verificato dati e avvisi.|Per i suoni personalizzati, carica di nuovo il file audio originale in Fratture.|In ogni strumento di monitoraggio apri Avvisi ad app chiusa e attivali su questo dispositivo. Verifica i nuovi avvisi, poi scegli Interrompi avvisi qui sul vecchio sito per evitare duplicati. Gli altri dispositivi restano attivi.|Apri Unified Tools",
      "Apertura dell’altro sito…|Verifica la copia su Unified Tools. L’originale resta qui.|File pronto. Importalo nell’altro sito.|Nessuna modifica. I tuoi dati sono intatti.|Annullato. Nessuna modifica.|Verifica alla riapertura riuscita. Questi salvataggi ospite sono stati ripristinati.|Importazione interrotta e annullata. Puoi riprovare.|Importazione annullata. Elementi precedenti ripristinati.|Alcuni dati sono illeggibili. Esporta un file per scegliere se ometterli.|Esportare un file parziale senza le categorie illeggibili qui sotto? Gli originali restano qui.|File parziale pronto. Categorie escluse.",
      "File non valido o incompatibile. Esporta una nuova copia.|Alcuni dati locali sono illeggibili. Controlla gli strumenti originali.|Verifica l’accesso alla memoria e lo spazio disponibile e riprova. Conserva l’originale.|Dati cambiati. Esporta la copia attuale prima di riprovare.|Scegli un’opzione per ogni differenza.|Impossibile verificare la copia. Controlla i dati o annulla l’importazione.|Nessun dato compatibile da esportare.|Impossibile collegare le schede. Consenti i popup e riprova o usa un file.|Apri la pagina del trasferimento dal menu degli strumenti di un sito supportato.",
      "Tema|Tema manuale|Lingua|Fuso orario|Strumento predefinito|Introduzione al pannello|Strumenti nascosti|Ordine strumenti|Pannelli|Progressi settimanali|Attività settimanali nascoste|Acquisto Onori del Percorso d’Acciaio|Modalità Circuito|Desideri Circuito|Riven salvati|Impostazioni Reliquie|Impostazioni equipaggiamento|Preferiti e piani Arbitrati|Filtri Arbitrati|Colori Arbitrati|Taglie preferite|Bacheche nascoste|Audio Taglie|Fratture preferite|Suggerimento account|Suggerimento condivisione Riven|Nome e dati del Rinvigorimento"
    ],
    pl:[
      "Zapisy gościa|Otwórz narzędzia jako gość|Przenieś do Unified Tools|Eksportuj plik|Importuj plik|Dołącz moją nazwę gracza i dane Wzmocnienia|Przywróć zapisy gościa z poprzedniej strony. Sprawdź każdą kategorię i w razie potrzeby anuluj przed wprowadzeniem zmian. Dane konta oraz logowania pozostają oddzielne.|Tutaj zaimportujesz plik gościa. Jeśli kopia jest na innym urządzeniu, najpierw ją tam wyeksportuj. Opcja nazwy gracza dotyczy eksportu. Zachowaj plik dla siebie.|Pobierz plik z poprzedniej strony",
      "Skopiuj zapisane Riveny, ulubione, plany, bieżące postępy i ustawienia. Oryginał zostaje tutaj. Zapisy konta, dane logowania, dźwięki i uprawnienia powiadomień pozostają oddzielne.|Otwórz Unified Tools w nowej karcie. Sprawdź tam kopię i zatwierdź lub anuluj.|Użyj pliku|W razie blokady okna, na innym urządzeniu lub w zainstalowanej aplikacji wyeksportuj plik tutaj i zaimportuj go w aplikacji docelowej. Zachowaj plik dla siebie.",
      "Sprawdź zapisy gościa|Wybierz opcję dla każdej różnicy. Zastąpienie obejmuje całą kategorię. Najpierw zamknij pozostałe karty narzędzi. Ta strona zachowuje lokalną kopię do następnego importu.|Zastosuj zmiany|Anuluj|Zachowaj obecne|Użyj kopii|Nowe|Identyczne|Wygasło · pominięto|Inne",
      "Postęp poniedziałkowy został wyzerowany.|Postęp piątkowy został wyzerowany.|Dodaj ponownie dźwięk w Szczelinach.",
      "Cofnij ostatni import|Przywróć zmienione elementy na tej stronie. Cofanie zostanie zatrzymane, jeśli zmieniły się po imporcie.|Pobierz poprzednie elementy|Zawiera tylko wcześniej zapisane elementy. Plik może zawierać nazwę gracza. Zachowaj go dla siebie.",
      "iPhone, własne dźwięki i alerty|Otwórz Unified Tools w Safari. Stuknij Udostępnij, potem Dodaj do ekranu początkowego. Jeśli zobaczysz opcję Otwórz jako aplikację internetową, włącz ją. Otwórz nową ikonę i zaimportuj w niej plik. Zachowaj starą aplikację do sprawdzenia danych i alertów.|Własny plik dźwiękowy dodaj ponownie w Szczelinach.|W każdym monitorze otwórz Alerty po zamknięciu i włącz je na tym urządzeniu. Po sprawdzeniu nowych alertów wybierz Zatrzymaj alerty tutaj na starej stronie, aby uniknąć duplikatów. Pozostałe urządzenia nadal działają.|Otwórz Unified Tools",
      "Otwieranie drugiej strony…|Sprawdź kopię w Unified Tools. Oryginał został tutaj.|Plik gotowy. Zaimportuj go na drugiej stronie.|Bez zmian. Zapisy pozostały nienaruszone.|Anulowano bez zmian.|Sprawdzono po ponownym otwarciu. Przywrócono te zapisy gościa.|Cofnięto przerwany import. Możesz spróbować ponownie.|Cofnięto ostatni import. Przywrócono poprzednie elementy.|Niektóre dane są nieczytelne. Podczas eksportu pliku możesz je pominąć.|Wyeksportować częściowy plik bez poniższych nieczytelnych kategorii? Oryginały zostaną tutaj.|Częściowy plik gotowy. Pominięto te kategorie.",
      "Plik nieprawidłowy lub nieobsługiwany. Wyeksportuj nową kopię.|Nie można odczytać części zapisów. Sprawdź oryginalne narzędzia.|Sprawdź dostęp do pamięci i wolne miejsce. Spróbuj ponownie. Zachowaj oryginał.|Zapisy się zmieniły. Przed ponowieniem wyeksportuj bieżącą kopię.|Wybierz opcję dla każdej różnicy.|Nie można sprawdzić kopii. Sprawdź zapisy lub cofnij import.|Brak obsługiwanych zapisów do eksportu.|Nie udało się połączyć kart. Zezwól na wyskakujące okna i ponów próbę lub użyj pliku.|Otwórz stronę przenoszenia z menu narzędzi obsługiwanej witryny.",
      "Motyw|Ręczny motyw|Język|Strefa czasowa|Domyślne narzędzie|Wprowadzenie do panelu|Ukryte narzędzia|Kolejność narzędzi|Sekcje panelu|Postęp tygodniowy|Ukryte zadania tygodniowe|Zakup w Zaszczytach Stalowej Ścieżki|Tryb Obwodu|Lista życzeń Obwodu|Zapisane Riveny|Ustawienia Reliktów|Ustawienia wyposażenia|Ulubione i plany Arbitrażu|Filtry Arbitrażu|Kolory Arbitrażu|Ulubione zlecenia|Ukryte tablice|Dźwięki zleceń|Ulubione Szczeliny|Wskazówka o koncie|Wskazówka o udostępnianiu Rivenu|Nazwa gracza i dane Wzmocnienia"
    ],
    es:[
      "Datos de invitado|Abrir herramientas como invitado|Mover a Unified Tools|Exportar archivo|Importar archivo|Incluir mi nombre y mis datos de Revigorización|Restaura los datos de invitado del sitio anterior. Puedes revisar cada categoría y cancelar antes de cambiar nada. Los datos y el acceso de la cuenta siguen aparte.|Importa aquí un archivo de invitado. Si la copia está en otro dispositivo, expórtala allí. La opción del nombre es para exportaciones. Guarda el archivo en privado.|Obtener archivo del sitio anterior",
      "Copia Rivens guardados, favoritos, planes, progreso actual y ajustes. El original se conserva aquí. Los datos de la cuenta, las credenciales, los sonidos y los permisos de alertas se mantienen aparte.|Abre Unified Tools en otra pestaña. Revisa allí la copia y confirma o cancela.|Usar un archivo|Si se bloquea la ventana o usas otro dispositivo o una app instalada, exporta aquí e importa el archivo en la app de destino. Guárdalo en privado.",
      "Revisar datos de invitado|Elige qué hacer con cada diferencia. Se sustituye la categoría completa. Primero cierra las demás pestañas de herramientas. Este sitio guarda una copia local hasta la próxima importación.|Aplicar cambios|Cancelar|Conservar lo actual|Usar lo recibido|Nuevo|Igual|Caducado · omitido|Diferente",
      "Se reinició el progreso del lunes.|Se reinició el progreso del viernes.|Vuelve a añadir el sonido en Fisuras.",
      "Deshacer última importación|Restaura los elementos afectados aquí. Si los editaste después, se detendrá la restauración.|Descargar datos anteriores|Solo incluye datos guardados anteriormente. El archivo puede contener un nombre de jugador. Guárdalo en privado.",
      "iPhone, sonidos propios y alertas|Abre Unified Tools en Safari. Toca Compartir y Añadir a pantalla de inicio. Activa Abrir como app web si aparece. Abre el nuevo icono e importa allí el archivo. Conserva la app anterior hasta verificar los datos y las alertas.|Para tu audio personalizado, sube de nuevo el sonido original en Fisuras.|En cada rastreador abre Alertas con la app cerrada y activa las alertas en este dispositivo. Tras comprobarlas, selecciona Detener alertas aquí en el sitio anterior para evitar duplicados. Los demás dispositivos siguen activos.|Abrir Unified Tools",
      "Abriendo el otro sitio…|Revisa la copia en Unified Tools. El original sigue aquí.|Archivo listo. Impórtalo en el otro sitio.|Sin cambios. Tus datos siguen intactos.|Cancelado. Sin cambios.|Verificado al volver a abrir. Se restauraron estos datos de invitado.|Se revirtió la importación interrumpida. Puedes volver a intentarlo.|Importación deshecha. Se restauraron los datos anteriores.|Algunos datos son ilegibles. Exporta un archivo para elegir si quieres omitirlos.|¿Exportar un archivo parcial sin las categorías ilegibles indicadas abajo? Los datos originales se quedan aquí.|Archivo parcial listo. Se omitieron estas categorías.",
      "Archivo no válido o incompatible. Exporta otra copia.|No se pudieron leer algunos datos locales. Revísalos en las herramientas originales.|Comprueba el acceso al almacenamiento y el espacio disponible. Reintenta y conserva el original.|Los datos cambiaron. Exporta la copia actual antes de reintentar.|Elige una opción para cada diferencia.|No se pudo verificar la copia. Revisa tus datos o deshaz la importación.|No hay datos compatibles para exportar.|No se pudieron conectar las pestañas. Permite ventanas emergentes y reintenta o usa un archivo.|Abre la página de traslado desde el menú de herramientas de un sitio compatible.",
      "Tema|Tema manual|Idioma|Zona horaria|Herramienta predeterminada|Introducción al panel|Herramientas ocultas|Orden de herramientas|Paneles|Progreso semanal|Tareas semanales ocultas|Compra de Honores del Camino de Acero|Modo del Circuito|Deseos del Circuito|Rivens guardados|Ajustes de reliquias|Ajustes de equipamiento|Favoritos y planes de Arbitrajes|Filtros de Arbitraje|Colores de Arbitraje|Contratos favoritos|Tableros ocultos|Audio de contratos|Fisuras favoritas|Consejo de cuenta|Aviso al compartir Rivens|Nombre y datos de Revigorización"
    ],
    pt:[
      "Dados de visitante|Abrir ferramentas como visitante|Migrar para Unified Tools|Exportar arquivo|Importar arquivo|Incluir meu nome e meus dados de Revigoração|Restaure os dados de visitante do site anterior. Revise cada categoria e cancele antes de qualquer alteração. Os dados da conta e o acesso ficam separados.|Importe um arquivo de visitante aqui. Se a cópia estiver em outro dispositivo, exporte nele primeiro. A opção de nome é para exportação. Mantenha o arquivo privado.|Obter arquivo do site anterior",
      "Copie Rivens salvos, favoritos, planos, progresso atual e ajustes. O original permanece aqui. Os dados da conta, o acesso, os sons e as permissões de alerta ficam separados.|Abra Unified Tools em outra aba. Confira a cópia lá e confirme ou cancele.|Usar um arquivo|Se a janela for bloqueada, ou em outro dispositivo ou aplicativo instalado, exporte aqui e importe o arquivo no destino. Mantenha o arquivo privado.",
      "Revisar dados de visitante|Escolha o que fazer com cada diferença. A substituição vale para a categoria inteira. Feche antes as outras abas das ferramentas. Este site guarda uma cópia local até a próxima importação.|Aplicar alterações|Cancelar|Manter os atuais|Usar os recebidos|Novo|Igual|Expirado · ignorado|Diferente",
      "O progresso de segunda foi reiniciado.|O progresso de sexta foi reiniciado.|Adicione seu som novamente em Fissuras.",
      "Desfazer última importação|Restaure os itens afetados neste site. A restauração para se você os editou após importar.|Baixar itens anteriores|Inclui apenas itens salvos anteriormente. O arquivo pode conter um nome de jogador. Mantenha-o privado.",
      "iPhone, sons personalizados e alertas|Abra Unified Tools no Safari. Toque em Compartilhar e Adicionar à Tela de Início. Ative Abrir como App da Web se aparecer. Abra o novo ícone e importe o arquivo lá. Mantenha o app antigo até conferir os dados e alertas.|Para áudio personalizado, envie o arquivo de som original novamente em Fissuras.|Em cada rastreador, abra Alertas com o app fechado e ative os alertas neste dispositivo. Depois de verificar os novos alertas, selecione Parar alertas aqui no site anterior para evitar duplicatas. Outros dispositivos continuam ativos.|Abrir Unified Tools",
      "Abrindo o outro site…|Confira a cópia em Unified Tools. O original continua aqui.|Arquivo pronto. Importe no outro site.|Nada mudou. Seus dados estão intactos.|Cancelado. Sem alterações.|Verificado ao reabrir. Estes dados de visitante foram restaurados.|A importação interrompida foi desfeita. Tente novamente.|Importação desfeita. Seus itens anteriores foram restaurados.|Alguns dados estão ilegíveis. Exporte um arquivo para escolher se quer ignorá-los.|Exportar um arquivo parcial sem as categorias ilegíveis abaixo? Os originais ficam aqui.|Arquivo parcial pronto. Estas categorias ficaram de fora.",
      "Arquivo inválido ou incompatível. Exporte outra cópia.|Alguns dados locais não puderam ser lidos. Confira nas ferramentas originais.|Confira o acesso ao armazenamento e o espaço disponível. Tente novamente e mantenha o original.|Os dados mudaram. Exporte a cópia atual antes de tentar novamente.|Escolha uma opção para cada diferença.|Não foi possível verificar a cópia. Confira seus dados ou desfaça a importação.|Sem dados compatíveis para exportar.|Não foi possível conectar as abas. Permita pop-ups e tente de novo ou use um arquivo.|Abra a página de migração no menu de ferramentas de um site compatível.",
      "Tema|Tema manual|Idioma|Fuso horário|Ferramenta padrão|Introdução ao painel|Ferramentas ocultas|Ordem das ferramentas|Painéis|Progresso semanal|Tarefas semanais ocultas|Compra nas Honrarias do Percurso de Aço|Modo do Circuito|Desejos do Circuito|Rivens salvos|Ajustes de Relíquias|Ajustes de equipamento|Favoritos e planos de Arbitragem|Filtros de Arbitragem|Cores de Arbitragem|Contratos favoritos|Quadros ocultos|Áudio de contratos|Fissuras favoritas|Dica da conta|Aviso de compartilhamento de Riven|Nome e dados de Revigoração"
    ],
    fr:[
      "Sauvegardes invité|Ouvrir les outils en invité|Passer à Unified Tools|Exporter un fichier|Importer un fichier|Inclure mon nom et mes données de Revigoration|Restaurez vos sauvegardes invité de l’ancien site. Vérifiez chaque catégorie et annulez avant toute modification. Les données du compte et les identifiants restent séparés.|Importez ici un fichier invité. Si la copie est sur un autre appareil, exportez-la d’abord sur celui-ci. L’option du nom sert à l’exportation. Gardez le fichier privé.|Obtenir le fichier sur l’ancien site",
      "Copiez vos Rivens enregistrés, favoris, projets, progrès en cours et réglages. L’original reste ici. Les sauvegardes de compte, identifiants, sons et autorisations d’alerte restent séparés.|Ouvrez Unified Tools dans un autre onglet. Vérifiez la copie, puis validez ou annulez.|Utiliser un fichier|En cas de fenêtre bloquée, de changement d’appareil ou d’application installée, exportez ici puis importez le fichier dans l’application cible. Gardez-le privé.",
      "Vérifier les données invité|Choisissez pour chaque différence. Le remplacement concerne toute la catégorie. Fermez d’abord les autres onglets des outils. Ce site garde une copie locale jusqu’à la prochaine importation.|Appliquer|Annuler|Conserver ici|Utiliser la copie|Nouveau|Identique|Expiré · ignoré|Différent",
      "La progression du lundi a été réinitialisée.|La progression du vendredi a été réinitialisée.|Ajoutez à nouveau le son dans Fissures.",
      "Annuler la dernière importation|Restaurez les éléments concernés ici. L’opération s’arrête si vous les avez modifiés depuis l’importation.|Télécharger les anciens éléments|Seuls les éléments enregistrés auparavant sont inclus. Ce fichier peut contenir un nom de joueur. Gardez-le privé.",
      "iPhone, sons personnalisés et alertes|Ouvrez Unified Tools dans Safari. Touchez Partager puis Sur l’écran d’accueil. Activez Ouvrir comme app web si proposé. Ouvrez la nouvelle icône et importez le fichier. Conservez l’ancienne app jusqu’à vérification des données et alertes.|Pour les sons personnalisés, ajoutez à nouveau le fichier audio d’origine dans Fissures.|Dans chaque outil de suivi, ouvrez Alertes quand l’app est fermée et activez les alertes sur cet appareil. Après vérification, choisissez Arrêter les alertes ici sur l’ancien site pour éviter les doublons. Les autres appareils restent actifs.|Ouvrir Unified Tools",
      "Ouverture de l’autre site…|Vérifiez la copie sur Unified Tools. L’original est toujours ici.|Fichier prêt. Importez-le sur l’autre site.|Aucune modification. Vos données sont intactes.|Annulé. Aucune modification.|Vérification après réouverture réussie. Ces données invité ont été restaurées.|Importation interrompue et annulée. Vous pouvez réessayer.|Importation annulée. Vos anciens éléments ont été restaurés.|Certaines sauvegardes sont illisibles. Exportez un fichier pour choisir de les ignorer.|Exporter un fichier partiel sans les catégories illisibles ci-dessous ? Les originaux resteront ici.|Fichier partiel prêt. Ces catégories sont exclues.",
      "Fichier invalide ou incompatible. Exportez une nouvelle copie.|Lecture impossible de certaines données locales. Vérifiez les outils d’origine.|Vérifiez l’accès au stockage et l’espace disponible avant de réessayer. Gardez l’original.|Données modifiées. Exportez la copie actuelle avant de réessayer.|Choisissez une option pour chaque différence.|Vérification impossible. Contrôlez vos sauvegardes ou annulez l’importation.|Aucune sauvegarde compatible à exporter.|Connexion impossible entre les onglets. Autorisez les fenêtres puis réessayez ou utilisez un fichier.|Ouvrez le transfert depuis le menu des outils d’un site compatible.",
      "Thème|Thème manuel|Langue|Fuseau horaire|Outil par défaut|Présentation du tableau de bord|Outils masqués|Ordre des outils|Panneaux du tableau de bord|Progression hebdomadaire|Tâches hebdomadaires masquées|Achat des Honneurs de la Route de l’Acier|Mode du Circuit|Souhaits du Circuit|Rivens enregistrés|Réglages des Reliques|Réglages de l’équipement|Favoris et projets des Arbitrages|Filtres des Arbitrages|Couleurs des Arbitrages|Mises à prix favorites|Tableaux masqués|Sons des mises à prix|Fissures favorites|Conseil de compte|Conseil de partage de Riven|Nom et données de Revigoration"
    ],
    en:[
      'Guest saves|Open tools as guest|Move to Unified Tools|Export file|Import file|Include my Invigoration name and inputs|Restore guest saves from the original site. You can review each category and cancel before anything changes. Account saves and sign-in details stay separate.|Import a guest file here. For a copy on another device, export from that device first. The name option below applies to exports. Keep your file private.|Get a file from the original site',
      'Copy your saved Rivens, favorites, plans, current progress and settings. Your original stays here. Account saves, sign-in details, sounds and alert permissions stay separate.|Open Unified Tools in a new tab. Review the copy there, then apply or cancel.|Use a file|For a blocked pop-up, another device or an installed app, export here and import the file in the destination app. Keep the file private.',
      'Review guest saves|Choose what to do with each difference. Replacing an item replaces that entire category. Close other tool tabs first. This site keeps one local backup until your next import.|Apply changes|Cancel|Keep here|Use incoming|New|Same|Expired · skipped|Different',
      'Monday progress has reset.|Friday progress has reset.|Add your sound file again in Fissures.',
      'Undo last import|Restore the affected items on this site. Undo stops if you have edited them since the import.|Download previous items|Only previously saved items are included. The file can contain a player name. Keep it private.',
      'iPhone, custom sounds and alerts|In Safari, open Unified Tools. Tap Share, then Add to Home Screen and enable Open as Web App if shown. Open the new icon and import your file there. Keep the old app until you have checked your saves and alerts.|For custom audio, upload the original sound file again in Fissures.|In each tracker, open Alerts while closed and enable alerts on this device. After checking the new alerts, select Stop alerts here on the old site to avoid duplicates. Other devices stay on.|Open Unified Tools',
      'Opening the other site…|Review the copy on Unified Tools. Your original is still here.|File prepared. Import it on the other site.|Nothing changed. Your current saves are intact.|Cancelled. No changes made.|Checked after reopening. These guest saves were restored.|Interrupted import rolled back. You can try again.|Last import undone. Your previous items are back.|Some guest saves are unreadable. Export a file to choose whether to skip those items.|Export a partial file without the unreadable categories listed below? Your original saves will stay here.|Partial file prepared. These categories were left out.',
      'Invalid or unsupported file. Export a fresh copy.|Some local saves could not be read. Check them in the original tools.|Check storage access and available space, then try again. Keep your original.|Saves changed. Export the current copy before trying again.|Choose an option for each difference.|Could not verify the copy. Review your saves or undo the import.|No supported saves to export.|Could not connect the tabs. Allow pop-ups and retry, or use a file.|Open the guest move page from the tools menu on a supported site.',
      'Theme|Manual theme|Language|Time zone|Default tool|Dashboard introduction|Hidden tools|Tool order|Dashboard panels|Weekly progress|Hidden weekly tasks|Steel Path Honors purchase|Circuit mode|Circuit wishlist|Saved Rivens|Relic settings|Loadout settings|Arbitration favorites and plans|Arbitration filters|Arbitration colors|Bounty favorites|Hidden boards|Bounty audio|Fissure favorites|Account tip|Riven sharing tip|Invigoration name and inputs'
    ]
  };
  let preference;
  try{preference=localStorage.getItem('riven-language-preference')}catch{}
  const language=[preference,...(navigator.languages||[]),navigator.language,'en']
    .filter(Boolean).map(value=>value.toLowerCase().split('-')[0]).find(code=>Object.hasOwn(translations,code));
  root.lang=language;
  root.dir=language==='ar'?'rtl':'ltr';
  const strings=new Map();
  [...groups,translations.en[groups.length]].forEach((names,index)=>{
    const keys=names.split('|'),values=translations[language][index]?.split('|');
    const labels=values?.length===keys.length?values:translations.en[index].split('|');
    keys.forEach((key,i)=>strings.set(key,labels[i]));
  });
  const t=id=>strings.get(id)||id;
  if(!document.querySelector('title[data-fixed]'))document.title=t('title')+' · Codex Calcs';
  for(const node of document.querySelectorAll('[data-t]'))node.textContent=t(node.dataset.t);

  function status(state,key=state){
    const el=$('status');
    el.dataset.state=state;
    el.textContent=key?t(key):'';
    if(key)el.focus();
  }
  function failure(error){
    const code=groups[7].split('|').includes(error?.code)?error.code:'STORAGE';
    status('error',code);
  }
  // Build-time literal locations. Never derive the other party from a referrer,
  // storage, a query string or the origin claimed in a received message.
  function address(url){
    const base=new URL(url);
    if(base.username||base.password||base.search||base.hash||!base.pathname.endsWith('/'))throw Error();
    if(base.protocol!=='https:'&&!(base.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(base.hostname)))throw Error();
    return new URL('move.html',base);
  }
  let original,destination;
  try{
    original=address(root.dataset.oldSite);
    destination=address(root.dataset.newSite);
    if(original.origin===destination.origin||![original.href,destination.href].includes(location.href))throw Error();
  }catch{
    status('error','HOST');
    return;
  }
  if(!store){status('error','STORAGE');return}
  const old=original.href===location.href;
  $('site').textContent=location.host;
  $('source').hidden=!old;
  $('local-option').hidden=old;
  $('new-site').hidden=!old;
  $('new-site').href=new URL('./',destination).href;
  if(!old){
    $('intro').textContent=t('arrival');
    $('file-info').textContent=t('receive');
    $('original').href=original.href;
    $('original').hidden=false;
    const picker=$('import').parentElement;
    picker.classList.add('primary');
    $('files').prepend(picker);
  }
  const include=$(old?'include-name':'local-name');

  let plan=null,busy=false;
  function show(id){
    for(const name of ['start','review','waiting','recovery'])$(name).hidden=name!==id;
    $('done').hidden=true;
    if(id==='start'){
      try{$('undo').hidden=!store.backup()}catch{$('undo').hidden=true}
    }
    if(id!=='review'){
      plan=null;
      $('rows').replaceChildren();
    }
  }
  function reset(){
    disconnect();
    show('start');
    status('cancelled');
  }
  function element(tag,text){
    const el=document.createElement(tag);
    if(text)el.textContent=text;
    return el;
  }
  function review(file){
    const next=store.preview(file);
    const rows=document.createDocumentFragment();
    next.rows.forEach(({key,label,status:kind,note,hereCount,incomingCount,hereValue,incomingValue},index)=>{
      const row=element('div');
      row.dataset.key=key;
      // The store supplies category counts and validated scalar settings only.
      const current=hereValue??hereCount,incoming=incomingValue??incomingCount;
      const summary=value=>element('bdi','('+value+')');
      const optionalName=key===playerKey&&kind==='new';
      if(kind==='conflict'||optionalName){
        const group=element('fieldset');
        group.append(element('legend',t(label)+' · '+t(kind)));
        for(const value of ['keep','replace']){
          const radio=element('input');
          radio.type='radio';
          radio.name='choice-'+index;
          radio.value=value;
          radio.required=true;
          const option=element('label');
          option.className='choice';
          option.append(radio,t(value));
          const detail=value==='keep'?current:incoming;
          if(detail!=null)option.append(summary(detail));
          group.append(option);
        }
        row.append(group);
      }else{
        const outcome=element('span',t(kind));
        if(incoming!=null)outcome.append(' ',summary(incoming));
        row.append(element('strong',t(label)),outcome);
      }
      if(note)row.append(element('small',t(note==='audio'?'audioNote':note)));
      rows.append(row);
    });
    plan=next;
    $('rows').replaceChildren(rows);
    show('review');
    status('review','');
    $('review-title').focus();
  }
  $('review').onsubmit=async event=>{
    event.preventDefault();
    if(!plan||busy)return;
    const choices=Object.create(null);
    for(const row of $('rows').children){
      const chosen=row.querySelector('input:checked');
      if(chosen)choices[row.dataset.key]=chosen.value;
    }
    busy=true;
    $('apply').disabled=$('cancel').disabled=true;
    try{
      const {changed}=await store.apply(plan,choices);
      if(changed){
        // Success is reported only by verify() reading the new values after navigation.
        location.reload();
        return;
      }
      show('start');
      status('unchanged');
    }catch(error){
      if(error?.code==='STALE')show('start');
      failure(error);
    }
    busy=false;
    $('apply').disabled=$('cancel').disabled=false;
  };
  $('cancel').onclick=reset;
  $('undo').onclick=()=>{
    disconnect();
    show('recovery');
    $('confirm-undo').focus();
  };
  $('cancel-undo').onclick=reset;
  $('confirm-undo').onclick=()=>{
    try{
      store.restore();
      show('start');
      status('undone');
    }catch(error){failure(error)}
  };

  function download(backup){
    try{
      let file,omitted;
      try{file=backup?store.backupFile():store.exportFile(include.checked)}
      catch(error){
        if(backup||error?.code!=='DAMAGED'||!error.skipped?.length)throw error;
        omitted=error.skipped.map(t);
        if(!window.confirm(t('partialPrompt')+'\n\n'+omitted.join('\n'))){
          status('cancelled');
          return;
        }
        file=store.exportFile(include.checked,error.skipped);
      }
      const url=URL.createObjectURL(new Blob([file],{type:'application/json'}));
      const link=element('a');
      link.href=url;
      link.download=backup?'codex-guest-backup.json':omitted?'codex-guest-partial.json':'codex-guest.json';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      status('exported',omitted?'partialDone':'exported');
      if(omitted)$('status').append(' ',omitted.join(' · '));
    }catch(error){failure(error)}
  }
  $('export').onclick=()=>download(false);
  $('backup').onclick=()=>download(true);
  $('import').onchange=async event=>{
    const input=event.target;
    const file=input.files[0];
    input.value='';
    if(!file||busy)return;
    disconnect();
    if(!file.size||file.size>store.maxBytes){status('error','INVALID');return}
    busy=true;
    const controls=$('start').querySelectorAll('input,button');
    for(const control of controls)control.disabled=true;
    try{review(await file.text())}
    catch(error){failure(error)}
    finally{
      busy=false;
      for(const control of controls)control.disabled=false;
    }
  };

  // Only the original page can send, after a click. A one-use channel binds
  // the reply to the specific document that answered, even if the tab navigates.
  const ready='codex-guest-ready-v1',link='codex-guest-link-v1';
  const nonce=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
  let handoff=null;
  function disconnect(){
    if(!handoff)return;
    clearTimeout(handoff.timer);
    handoff.port?.close();
    handoff=null;
  }
  function blocked(){
    disconnect();
    show('start');
    status('error','BLOCKED');
  }
  function wait(peer){
    handoff={peer,timer:setTimeout(blocked,25000)};
    return handoff;
  }
  $('stop').onclick=reset;
  $('send').onclick=()=>{
    if(!old||busy||handoff)return;
    let file;
    try{file=store.exportFile(include.checked)}catch(error){
      if(error?.code==='DAMAGED'&&error.skipped?.length)status('error','damagedSend');
      else failure(error);
      return;
    }
    try{
      const popup=window.open(destination.href,'_blank');
      if(!popup||popup.closed){blocked();return}
      wait(popup).file=file;
      show('waiting');
      status('waiting');
    }catch{blocked()}
  };
  window.addEventListener('message',event=>{
    const job=handoff;
    if(!job||job.port||event.source!==job.peer||event.origin!==(old?destination:original).origin)return;
    const data=event.data;
    if(old){
      if(data?.type!==ready||!nonce(data.challenge))return;
      try{
        const {port1,port2}=new MessageChannel();
        const proof=crypto.randomUUID();
        job.port=port1;
        port1.onmessage=event=>{
          if(job!==handoff)return;
          if(job.file){
            if(event.data?.proof!==proof)return;
            port1.postMessage({file:job.file,proof});
            job.file=null;
          }else{
            if(event.data?.ok!==true){blocked();return}
            disconnect();
            show('start');
            status('sent');
          }
        };
        job.peer.postMessage({type:link,challenge:data.challenge,proof},destination.origin,[port2]);
      }catch{blocked()}
    }else{
      if(data?.type!==link||data.challenge!==job.challenge||!nonce(data.proof)||event.ports.length!==1)return;
      const port=job.port=event.ports[0];
      window.opener=null;
      port.onmessage=event=>{
        if(job!==handoff||event.data?.proof!==data.proof||typeof event.data.file!=='string')return;
        try{
          review(event.data.file);
          port.postMessage({ok:true});
        }catch(error){
          port.postMessage({ok:false});
          failure(error);
        }finally{disconnect()}
      };
      port.postMessage({proof:data.proof});
    }
  });
  window.addEventListener('pagehide',disconnect);
  window.addEventListener('pageshow',event=>{
    if(event.persisted)location.reload();
  });
  try{
    const recovered=store.recover();
    const result=store.verify();
    show('start');
    if(result){
      $('restored').replaceChildren(...result.restored.map(label=>element('li',t(label))));
      $('done').hidden=false;
      status('restored');
    }else if(recovered){
      status('recovered');
    }else{
      status('ready','');
      if(!old&&window.opener&&window.opener!==window){
        const peer=window.opener;
        const challenge=crypto.randomUUID();
        wait(peer).challenge=challenge;
        peer.postMessage({type:ready,challenge},original.origin);
      }
    }
  }catch(error){
    disconnect();
    show('start');
    failure(error);
    // Keep the journal intact. Allow the player to export the current state
    // and leave this screen deliberately if automatic recovery cannot finish.
    const exit={
      en:'Recovery is incomplete. Export your current saves first. Open the tools once with the current values and keep the recovery copy?',
      de:'Wiederherstellung unvollständig. Exportiere erst die Spielstände. Tools einmal mit den aktuellen Daten öffnen und die Sicherung behalten?',
      es:'Recuperación incompleta. Exporta tus datos primero. ¿Abrir las herramientas una vez con los datos actuales y conservar la copia?',
      pt:'Recuperação incompleta. Exporte os dados primeiro. Abrir as ferramentas uma vez com os dados atuais e manter a cópia?',
      fr:'Récupération incomplète. Exportez vos données d’abord. Ouvrir les outils une fois avec les données actuelles et garder la sauvegarde ?',
      it:'Recupero incompleto. Esporta prima i dati. Aprire gli strumenti una volta con i dati attuali mantenendo la copia?',
      pl:'Odzyskiwanie nieukończone. Najpierw wyeksportuj dane. Otworzyć narzędzia raz z bieżącymi danymi i zachować kopię?',
      ru:'Восстановление не завершено. Сначала экспортируйте данные. Открыть инструменты один раз с текущими данными и сохранить резервную копию?',
      zh:'恢复未完成。请先导出当前存档。要保留备份并使用当前数据打开一次工具吗？',
      ja:'復元が完了していません。まず現在のデータをエクスポートしてください。バックアップを残し、現在のデータで一度だけツールを開きますか？',
      ar:'لم يكتمل الاسترداد. صدّر بياناتك أولًا. هل تفتح الأدوات مرة واحدة بالقيم الحالية وتحتفظ بنسخة الاسترداد؟'
    };
    $('home').addEventListener('click',event=>{
      try{
        const journal=JSON.parse(localStorage.getItem('codex-guest-move-v1'));
        if(!['writing','restoring'].includes(journal?.phase))return;
        if(!window.confirm(exit[language]))return event.preventDefault();
        sessionStorage.setItem('codex-recovery-exit-v1',JSON.stringify([journal.phase,journal.id]));
      }catch{event.preventDefault();failure(error)}
    });
  }
})();

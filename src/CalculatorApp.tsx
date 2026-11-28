import { createContext, useContext, useState, type ReactNode } from 'react';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { setStringAsync } from 'expo-clipboard';
import { SafeAreaView } from 'react-native-safe-area-context';
import { calculate, convert, convertAreaVolume, formatNumber, layer, parseNumber, scaleWithUnits, slope, units } from './domain';

import { artThemes, type ArtTheme } from './ArtThemes';
import DailyQuote, { useDailyQuote } from './DailyQuote';
import JournalPanel from './JournalPanel';
import { useJournal, type JournalRecord } from './useJournal';

const tabs = [
  { key: 'calculator', label: 'Számológép', icon: '±' },
  { key: 'converter', label: 'Átváltás', icon: '⇄' },
  { key: 'landscape', label: 'Tájépítészet', icon: '△' },
  { key: 'journal', label: 'Napló', icon: '▤' },
] as const;

type RecordCalculation = (entry: JournalRecord) => void;
type CalculationPanelProps = { onRecord: RecordCalculation; dailyQuote?: ReactNode };
type CalculationResult = { value: string; formula: string };

const trigKeys = ['sin', 'cos', 'tan'];
const keypad = [
  trigKeys,
  ['C', '(', ')', '⌫'],
  ['7', '8', '9', '÷'],
  ['4', '5', '6', '×'],
  ['1', '2', '3', '−'],
  [',', '0', '=', '+'],
];

const keyNames: Record<string, string> = {
  sin: 'Szinusz', cos: 'Koszinusz', tan: 'Tangens',
  C: 'Törlés', '(': 'Nyitó zárójel', ')': 'Záró zárójel', '⌫': 'Utolsó karakter törlése',
  '÷': 'Osztás', '×': 'Szorzás', '−': 'Kivonás', ',': 'Tizedesvessző', '=': 'Egyenlő', '+': 'Összeadás',
};

function getError(error: unknown) {
  return error instanceof Error ? error.message : 'A számítás nem sikerült.';
}

const imolaMark: ImageSourcePropType = require('../assets/imola-mark.png');

function BotanicalSeal() {
  const { styles } = useContext(ThemeContext);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.seal}>
      <View style={styles.sealFrame} />
      <Image accessible={false} source={imolaMark} resizeMode="contain" style={styles.sealFlower} />
    </View>
  );
}

function Artwork({ source, large = false }: { source: ImageSourcePropType; large?: boolean }) {
  const { styles } = useContext(ThemeContext);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={large ? styles.largeArtwork : styles.artwork}
    >
      <Image accessible={false} resizeMode="cover" source={source} style={styles.artworkImage} />
    </View>
  );
}

function SectionHeading({
  title, description, artwork, largeArtwork = false, dailyQuote, quoteBeforeDescription = false,
}: {
  title: string;
  description: string;
  artwork?: ImageSourcePropType;
  largeArtwork?: boolean;
  dailyQuote?: ReactNode;
  quoteBeforeDescription?: boolean;
}) {
  const { styles } = useContext(ThemeContext);
  return (
    <View style={artwork ? [styles.headingCard, largeArtwork && styles.headingCardLargeArtwork] : styles.heading}>
      <View style={artwork ? styles.headingCopy : styles.heading}>
        <Text accessibilityRole="header" style={[styles.headingTitle, largeArtwork && styles.headingTitleBesideArtwork]}>{title}</Text>
        {quoteBeforeDescription && dailyQuote}
        <Text style={styles.headingDescription}>{description}</Text>
        {!quoteBeforeDescription && dailyQuote}
      </View>
      {artwork ? <Artwork source={artwork} large={largeArtwork} /> : null}
    </View>
  );
}

function ChoiceGroup({
  label, items, selected, onSelect,
}: {
  label: string;
  items: readonly string[];
  selected: string;
  onSelect: (choice: string) => void;
}) {
  const { styles } = useContext(ThemeContext);
  return (
    <View style={styles.choiceGroup}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choices}>
        {items.map((choice) => (
          <Pressable
            key={choice}
            accessibilityLabel={label + ' ' + choice}
            accessibilityRole="button"
            accessibilityState={{ selected: choice === selected }}
            onPress={() => onSelect(choice)}
            style={({ pressed }) => [
              styles.choice, choice === selected && styles.choiceSelected, pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.choiceText, choice === selected && styles.choiceTextSelected]}>{choice}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function NumberField({
  label, value, onChange, example, signed = false,
}: { label: string; value: string; onChange: (value: string) => void; example: string; signed?: boolean }) {
  const { styles, colors } = useContext(ThemeContext);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={label}
          autoCorrect={false}
          autoCapitalize="none"
          value={value}
          onChangeText={onChange}
          placeholder={example}
          placeholderTextColor={colors.muted}
          style={styles.input}
          keyboardType="decimal-pad"
          returnKeyType="done"
          maxLength={50}
        />
        {signed ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Előjel váltása"
            onPress={() => onChange(/^[-−]/.test(value) ? value.slice(1) : '-' + value)}
            style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
          >
            <Text style={styles.choiceTextSelected}>±</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function Action({
  children, onPress, secondary = false,
}: { children: string; onPress: () => void; secondary?: boolean }) {
  const { styles } = useContext(ThemeContext);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.action, secondary && styles.actionSecondary, pressed && styles.pressed]}
    >
      <Text style={[styles.actionText, secondary && styles.actionTextSecondary]}>{children}</Text>
    </Pressable>
  );
}

function ErrorText({ children }: { children: string }) {
  const { styles } = useContext(ThemeContext);
  return <Text accessibilityRole="alert" style={styles.error}>{children}</Text>;
}

function CopyButton({ value }: { value: string }) {
  const { styles } = useContext(ThemeContext);
  const [message, setMessage] = useState('');
  return (
    <View>
      <Action
        secondary
        onPress={() => {
          void setStringAsync(value)
            .then((success) => setMessage(success ? 'Másolva' : 'A másolás nem sikerült'))
            .catch(() => setMessage('A másolás nem sikerült'));
        }}
      >
        Másolás
      </Action>
      {message ? <Text accessibilityLiveRegion="polite" style={styles.copyStatus}>{message}</Text> : null}
    </View>
  );
}

function ResultCard({ value, formula }: { value: string; formula: string }) {
  const { styles } = useContext(ThemeContext);
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={styles.resultCard}>
      <Text style={styles.label}>Eredmény</Text>
      <Text accessibilityLiveRegion="polite" selectable style={styles.resultValue}>{value}</Text>
      <View style={styles.resultActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded(!expanded)}
          style={({ pressed }) => [styles.action, styles.actionSecondary, pressed && styles.pressed]}
        >
          <Text style={styles.actionTextSecondary}>{expanded ? 'Képlet elrejtése' : 'Képlet'}</Text>
        </Pressable>
        <CopyButton key={value} value={value} />
      </View>
      {expanded ? <Text selectable style={styles.formula}>{formula}</Text> : null}
    </View>
  );
}

function CalculatorPanel({ onRecord, dailyQuote }: CalculationPanelProps) {
  const { styles, art } = useContext(ThemeContext);
  const [expression, setExpression] = useState('');
  const [result, setResult] = useState<number>();
  const [error, setError] = useState('');

  function pressKey(key: string) {
    setError('');
    if (key === '=') {
      if (!expression) return;
      try {
        const value = calculate(expression);
        setResult(value);
        onRecord({ category: 'Számológép', operation: expression, result: formatNumber(value) });
      } catch (failure) {
        setResult(undefined);
        setError(getError(failure));
      }
      return;
    }

    let next = expression;
    if (result !== undefined) {
      next = ['+', '−', '×', '÷'].includes(key) ? String(result).replace('.', ',') : '';
    }
    setResult(undefined);

    if (key === 'C') setExpression('');
    else if (key === '⌫') {
      const withoutFunction = expression.replace(/(?:sin|cos|tan)\($/, '');
      setExpression(withoutFunction === expression ? expression.slice(0, -1) : withoutFunction);
    } else {
      const entry = trigKeys.includes(key) ? key + '(' : key;
      if (next.length + entry.length <= 120) setExpression(next + entry);
    }
  }

  return (
    <>
      <SectionHeading title="Számológép" description="Alapműveletek és trigonometria fokban (°)." dailyQuote={dailyQuote} />
      <View style={styles.display}>
        <View style={styles.displayCopy}>
          <Text style={styles.displayTitle}>{result === undefined ? 'Kifejezés' : 'Eredmény'}</Text>
          {result !== undefined ? (
            <Text selectable style={styles.expression}>{expression} =</Text>
          ) : null}
          <Text
            accessibilityLiveRegion="polite"
            adjustsFontSizeToFit
            minimumFontScale={0.48}
            numberOfLines={2}
            selectable
            style={styles.displayNumber}
          >
            {result === undefined ? expression || '0' : formatNumber(result)}
          </Text>
          {error ? <ErrorText>{error}</ErrorText> : null}
        </View>
        <Artwork source={art.calculator} />
      </View>
      <View style={styles.keypad}>
        {keypad.map((row) => (
          <View key={row[0]} style={styles.keyRow}>
            {row.map((key) => {
              const equals = key === '=';
              const special = Boolean(keyNames[key]) && key !== ',';
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={keyNames[key] ?? key}
                  onPress={() => pressKey(key)}
                  style={({ pressed }) => [
                    styles.key, special && styles.keySpecial, equals && styles.keyEquals, pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.keyText, special && styles.keySpecialText, equals && styles.keyEqualsText]}>
                    {key}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      {result !== undefined ? <CopyButton key={String(result)} value={formatNumber(result)} /> : null}
    </>
  );
}

const areaVolumeCategory = 'Terület ↔ térfogat';
const areaUnits = units.Terület;
const volumeUnits = units.Térfogat;
const lengthUnits = units.Hossz;
const unitCategories = [...Object.keys(units), areaVolumeCategory];

function ConverterPanel({ onRecord, dailyQuote }: CalculationPanelProps) {
  const { art } = useContext(ThemeContext);
  const [category, setCategory] = useState('Terület');
  const [from, setFrom] = useState('ha');
  const [to, setTo] = useState('m²');
  const [input, setInput] = useState('');
  const [thickness, setThickness] = useState('');
  const [thicknessUnit, setThicknessUnit] = useState('cm');
  const [error, setError] = useState('');
  const [result, setResult] = useState<CalculationResult>();
  const crossDimension = category === areaVolumeCategory;
  const fromArea = areaUnits.includes(from);
  const fromUnits = crossDimension ? (fromArea ? areaUnits : volumeUnits) : units[category];
  const toUnits = crossDimension ? (fromArea ? volumeUnits : areaUnits) : units[category];

  function resetResult() {
    setResult(undefined);
    setError('');
  }

  function changeCategory(next: string) {
    if (next === category) return;
    setCategory(next);
    setFrom(next === areaVolumeCategory ? 'm²' : units[next][0]);
    setTo(next === areaVolumeCategory ? 'm³' : units[next][1]);
    resetResult();
  }

  function submit() {
    Keyboard.dismiss();
    resetResult();
    try {
      const value = parseNumber(input);
      let operation = `${input.trim()} ${from} → ${to}`;
      let calculated: CalculationResult;
      if (crossDimension) {
        const depth = parseNumber(thickness);
        const resultValue = convertAreaVolume(value, from, to, depth, thicknessUnit);
        const formula = fromArea
          ? 'Térfogat (m³) = terület (m²) × vastagság (m)'
          : 'Terület (m²) = térfogat (m³) ÷ vastagság (m)';
        operation += ` · ${thickness.trim()} ${thicknessUnit} vastagság`;
        calculated = {
          value: formatNumber(resultValue) + ' ' + to,
          formula: formula + '\nVastagság: ' + formatNumber(convert(depth, thicknessUnit, 'm')) + ' m',
        };
      } else {
        calculated = {
          value: formatNumber(convert(value, from, to)) + ' ' + to,
          formula: '1 ' + from + ' = ' + formatNumber(convert(1, from, to)) + ' ' + to,
        };
      }
      setResult(calculated);
      onRecord({ category: 'Átváltás', operation, result: calculated.value });
    } catch (failure) {
      setError(getError(failure));
    }
  }

  return (
    <>
      <SectionHeading title="Átváltás" description="Válassz mértékegységet és adj meg egy értéket." artwork={art.converter} dailyQuote={dailyQuote} quoteBeforeDescription />
      <ChoiceGroup label="Mennyiség" items={unitCategories} selected={category} onSelect={changeCategory} />
      <NumberField label="Érték" signed={!crossDimension} example="pl. 1,25" value={input} onChange={(value) => { setInput(value); resetResult(); }} />
      <ChoiceGroup label="Ebből" items={fromUnits} selected={from} onSelect={(value) => { setFrom(value); resetResult(); }} />
      <Action secondary onPress={() => { setFrom(to); setTo(from); resetResult(); }}>⇅  Egységek felcserélése</Action>
      <ChoiceGroup label="Ebbe" items={toUnits} selected={to} onSelect={(value) => { setTo(value); resetResult(); }} />
      {crossDimension ? (
        <>
          <NumberField
            label={'Rétegvastagság (' + thicknessUnit + ')'}
            example="pl. 7,5"
            value={thickness}
            onChange={(value) => { setThickness(value); resetResult(); }}
          />
          <ChoiceGroup
            label="Rétegvastagság egysége"
            items={lengthUnits}
            selected={thicknessUnit}
            onSelect={(value) => { setThicknessUnit(value); resetResult(); }}
          />
        </>
      ) : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Action onPress={submit}>Átváltás</Action>
      {result ? <ResultCard key={result.value} value={result.value} formula={result.formula} /> : null}
    </>
  );
}


const tools = ['Méretarány', 'Lejtés', 'Rétegtérfogat'] as const;
type LandscapeTool = typeof tools[number];
const directions = ['Terv → valóság', 'Valóság → terv'];

function LandscapePanel({ onRecord, dailyQuote }: CalculationPanelProps) {
  const { art } = useContext(ThemeContext);
  const [tool, setTool] = useState<LandscapeTool>('Méretarány');
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [direction, setDirection] = useState(directions[0]);
  const [distanceUnit, setDistanceUnit] = useState('cm');
  const [planReference, setPlanReference] = useState('1');
  const [planUnit, setPlanUnit] = useState('cm');
  const [realReference, setRealReference] = useState('200');
  const [realUnit, setRealUnit] = useState('cm');
  const [error, setError] = useState('');
  const [result, setResult] = useState<CalculationResult>();

  function resetResult() {
    setResult(undefined);
    setError('');
  }

  function changeTool(choice: string) {
    if (choice === tool) return;
    setTool(choice as LandscapeTool);
    setFirst('');
    setSecond('');
    resetResult();
  }

  function submit() {
    Keyboard.dismiss();
    resetResult();
    try {
      const a = parseNumber(first);
      let operation: string;
      let calculated: CalculationResult;
      if (tool === 'Méretarány') {
        const toReal = direction === directions[0];
        const plan = parseNumber(planReference);
        const real = parseNumber(realReference);
        const referenceInputUnit = toReal ? planUnit : realUnit;
        const referenceResultUnit = toReal ? realUnit : planUnit;
        const referenceValue = convert(a, distanceUnit, referenceInputUnit);
        const value = scaleWithUnits(referenceValue, plan, planUnit, real, realUnit, toReal);
        const outputUnit = toReal ? 'm' : 'cm';
        const formulaText = toReal
          ? 'Valós távolság = terven mért távolság ÷ tervi referencia × valós referencia'
          : 'Terven mért távolság = valós távolság ÷ valós referencia × tervi referencia';
        const reference = formatNumber(plan) + ' ' + planUnit + ' a terven = '
          + formatNumber(real) + ' ' + realUnit + ' a valóságban';
        operation = `${first.trim()} ${distanceUnit} · ${direction}\n`
          + `${planReference.trim()} ${planUnit} a terven = ${realReference.trim()} ${realUnit} a valóságban`;
        calculated = {
          value: formatNumber(convert(value, referenceResultUnit, outputUnit)) + ' ' + outputUnit,
          formula: formulaText + '\n' + reference,
        };
      } else if (tool === 'Lejtés') {
        const distance = parseNumber(second);
        const value = slope(a, distance);
        operation = `${first.trim()} m szintkülönbség · ${second.trim()} m vízszintes távolság`;
        calculated = {
          value: formatNumber(value.percent) + ' %  /  ' + formatNumber(value.degrees) + '°',
          formula: 'Lejtés (%) = szintkülönbség ÷ vízszintes távolság × 100\nSzög (°) = arctan(szintkülönbség ÷ vízszintes távolság) × 180 ÷ π',
        };
      } else {
        const depth = parseNumber(second);
        const value = layer(a, depth);
        operation = `${first.trim()} m² × ${second.trim()} cm`;
        calculated = {
          value: formatNumber(value) + ' m³  /  ' + formatNumber(convert(value, 'm³', 'L')) + ' L',
          formula: 'Térfogat (m³) = felület (m²) × rétegvastagság (cm) ÷ 100',
        };
      }
      setResult(calculated);
      onRecord({ category: tool, operation, result: calculated.value });
    } catch (failure) {
      setError(getError(failure));
    }
  }

  const labels = {
    Méretarány: [
      (direction === directions[0] ? 'Terven mért távolság' : 'Valós távolság') + ' (' + distanceUnit + ')',
    ],
    Lejtés: ['Szintkülönbség (m)', 'Vízszintes távolság (m)'],
    Rétegtérfogat: ['Felület (m²)', 'Rétegvastagság (cm)'],
  }[tool];
  const examples = { Méretarány: ['pl. 2,5'], Lejtés: ['pl. 0,5', 'pl. 10'], Rétegtérfogat: ['pl. 24', 'pl. 7,5'] }[tool];

  return (
    <>
      <SectionHeading title="Tájépítészet" description="Számítások tervhez és terepi munkához." artwork={art.landscape} largeArtwork dailyQuote={dailyQuote} />
      <ChoiceGroup label="Számítás" items={tools} selected={tool} onSelect={changeTool} />
      {tool === 'Méretarány' ? (
        <>
          <NumberField
            label={'Referenciatávolság a terven (' + planUnit + ')'}
            example="pl. 1"
            value={planReference}
            onChange={(value) => { setPlanReference(value); resetResult(); }}
          />
          <ChoiceGroup
            label="Tervi referencia egysége"
            items={lengthUnits}
            selected={planUnit}
            onSelect={(value) => { setPlanUnit(value); resetResult(); }}
          />
          <NumberField
            label={'Referenciatávolság a valóságban (' + realUnit + ')'}
            example="pl. 200"
            value={realReference}
            onChange={(value) => { setRealReference(value); resetResult(); }}
          />
          <ChoiceGroup
            label="Valós referencia egysége"
            items={lengthUnits}
            selected={realUnit}
            onSelect={(value) => { setRealUnit(value); resetResult(); }}
          />
          <ChoiceGroup label="Irány" items={directions} selected={direction} onSelect={(value) => {
            if (value !== direction) {
              setDirection(value);
              setDistanceUnit(value === directions[0] ? 'cm' : 'm');
              setFirst('');
              resetResult();
            }
          }} />
          <ChoiceGroup label="Bemeneti egység" items={lengthUnits} selected={distanceUnit} onSelect={(value) => {
            setDistanceUnit(value);
            resetResult();
          }} />
        </>
      ) : null}
      <NumberField label={labels[0]} signed={tool === 'Lejtés'} example={examples[0]} value={first} onChange={(value) => { setFirst(value); resetResult(); }} />
      {tool !== 'Méretarány' ? (
        <NumberField label={labels[1]} example={examples[1]} value={second} onChange={(value) => { setSecond(value); resetResult(); }} />
      ) : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Action onPress={submit}>Számítás</Action>
      {result ? <ResultCard key={result.value} value={result.value} formula={result.formula} /> : null}
    </>
  );
}

function Panel({ active, children }: { active: boolean; children: ReactNode }) {
  const { styles } = useContext(ThemeContext);
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={active ? styles.panelScroll : styles.hidden}
      contentContainerStyle={styles.scroll}
    >
      {children}
    </ScrollView>
  );
}

export default function CalculatorApp() {
  const journal = useJournal();
  const quote = useDailyQuote();
  const [tab, setTab] = useState<typeof tabs[number]['key']>('calculator');
  const [theme, setTheme] = useState(themedStyles[0]);
  const [themesExpanded, setThemesExpanded] = useState(false);
  const { styles } = theme;
  const dailyQuote = quote && <DailyQuote quote={quote} color={theme.colors.muted} linkColor={theme.colors.primary} />;

  return (
    <ThemeContext.Provider value={theme}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView style={styles.shell} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.frame}>
            <View style={styles.brand}>
              <BotanicalSeal />
              <Text style={styles.brandName}>Terepnapló</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: themesExpanded }}
                onPress={() => {
                  Keyboard.dismiss();
                  setThemesExpanded(!themesExpanded);
                }}
                style={({ pressed }) => [styles.themeButton, pressed && styles.pressed]}
              >
                <Text style={styles.themeButtonText}>Témák</Text>
              </Pressable>
            </View>
            {themesExpanded ? (
              <View style={styles.themePicker}>
                {themedStyles.map((option) => (
                  <Pressable
                    key={option.name}
                    accessibilityRole="button"
                    accessibilityState={{ selected: option === theme }}
                    onPress={() => {
                      setTheme(option);
                      setThemesExpanded(false);
                    }}
                    style={({ pressed }) => [
                      styles.choice, styles.themeChoice, option === theme && styles.choiceSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View accessible={false} style={[styles.themeSwatch, { backgroundColor: option.colors.primary }]} />
                    <Text style={[styles.choiceText, option === theme && styles.choiceTextSelected]}>{option.name}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <Panel active={tab === 'calculator'}><CalculatorPanel onRecord={journal.record} dailyQuote={dailyQuote} /></Panel>
            <Panel active={tab === 'converter'}><ConverterPanel onRecord={journal.record} dailyQuote={dailyQuote} /></Panel>
            <Panel active={tab === 'landscape'}><LandscapePanel onRecord={journal.record} dailyQuote={dailyQuote} /></Panel>
            <Panel active={tab === 'journal'}>
              <JournalPanel
                entries={journal.entries}
                ready={journal.ready}
                error={journal.error}
                saveNote={journal.saveNote}
                colors={theme.colors}
                dailyQuote={dailyQuote}
              />
            </Panel>
            <View accessibilityRole="tablist" style={styles.tabBar}>
              {tabs.map(({ key, icon, label }) => (
                <Pressable
                  key={key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: tab === key }}
                  accessibilityLabel={label}
                  onPress={() => { Keyboard.dismiss(); setTab(key); }}
                  style={({ pressed }) => [styles.tab, tab === key && styles.tabSelected, pressed && styles.pressed]}
                >
                  <Text accessible={false} style={[styles.tabIcon, tab === key && styles.tabSelectedText]}>{icon}</Text>
                  <Text style={[styles.tabLabel, tab === key && styles.tabSelectedText]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemeContext.Provider>
  );
}

const createStyles = (colors: ArtTheme['colors']) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  shell: { flex: 1, alignItems: 'center' },
  frame: { flex: 1, width: '100%', maxWidth: 550 },
  brand: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 22,
    paddingVertical: 9, borderBottomWidth: 1, borderColor: colors.rule,
  },
  brandName: {
    flex: 1, color: colors.primary, fontSize: 23, fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  themeButton: {
    minHeight: 44, paddingHorizontal: 13, justifyContent: 'center',
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.rule, borderRadius: 12,
  },
  themeButtonText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  themePicker: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 7, padding: 12, marginHorizontal: 20, marginTop: 10,
    borderRadius: 15, borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.paper,
  },
  themeChoice: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  themeSwatch: { width: 10, height: 10, borderRadius: 5 },
  seal: {
    width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: colors.primary,
    backgroundColor: colors.blush, alignItems: 'center', justifyContent: 'center',
  },
  sealFrame: { position: 'absolute', inset: 3, borderWidth: 1, borderColor: colors.rule, borderRadius: 18 },
  sealFlower: { width: 45, height: 45 },
  panelScroll: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24, gap: 15 },
  hidden: { display: 'none' },
  heading: { gap: 5 },
  headingCard: {
    flexDirection: 'row', minHeight: 103, borderRadius: 20, borderWidth: 1,
    borderColor: colors.rule, backgroundColor: colors.paper, overflow: 'hidden',
  },
  headingCardLargeArtwork: { minHeight: 152 },
  headingCopy: { flex: 1, minWidth: 0, gap: 5, padding: 14, justifyContent: 'center' },
  artwork: {
    position: 'relative', width: '26%', maxWidth: 125, overflow: 'hidden',
    borderLeftWidth: 1, borderColor: colors.rule, backgroundColor: colors.blush,
  },
  largeArtwork: {
    position: 'relative', width: '36%', maxWidth: 150, overflow: 'hidden', borderLeftWidth: 1,
    borderColor: colors.rule, backgroundColor: colors.blush,
  },
  artworkImage: { position: 'absolute', width: '100%', height: '100%' },
  headingTitle: {
    color: colors.ink, fontSize: 33, fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  headingTitleBesideArtwork: { fontSize: 28 },
  headingDescription: { color: colors.muted, fontSize: 15 },
  display: {
    minHeight: 126, borderWidth: 1, borderColor: colors.rule, flexDirection: 'row',
    borderRadius: 22, backgroundColor: colors.blush, overflow: 'hidden',
  },
  displayCopy: { flex: 1, minWidth: 0, padding: 18, justifyContent: 'space-between', gap: 8 },
  displayTitle: { color: colors.primary, fontSize: 14, fontWeight: '600' },
  displayNumber: { textAlign: 'right', color: colors.ink, fontSize: 45, fontVariant: ['tabular-nums'] },
  expression: { textAlign: 'right', color: colors.muted, fontSize: 17, fontVariant: ['tabular-nums'] },
  keypad: { gap: 8 },
  keyRow: { flexDirection: 'row', gap: 8 },
  key: {
    flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center',
    borderRadius: 15, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.rule,
  },
  keySpecial: { backgroundColor: colors.blush },
  keyEquals: { backgroundColor: colors.primary, borderColor: colors.primary },
  keyText: { fontSize: 26, color: colors.ink, fontVariant: ['tabular-nums'] },
  keySpecialText: { color: colors.primary },
  keyEqualsText: { color: '#FFFFFF' },
  pressed: { opacity: 0.75 },
  choiceGroup: { gap: 7 },
  label: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choice: {
    minHeight: 48, minWidth: 48, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 12,
    borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.paper, justifyContent: 'center',
  },
  choiceSelected: { backgroundColor: colors.blush, borderColor: colors.primary },
  choiceText: { color: colors.muted, textAlign: 'center', fontSize: 14 },
  choiceTextSelected: { color: colors.primary, fontWeight: '700' },
  field: { gap: 7 },
  inputRow: { flexDirection: 'row', gap: 7 },
  input: {
    flex: 1,
    minHeight: 52, borderWidth: 1, borderColor: colors.rule, borderRadius: 13,
    backgroundColor: colors.paper, color: colors.ink, fontSize: 19, paddingHorizontal: 13, paddingVertical: 10,
  },
  action: {
    minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, justifyContent: 'center',
    alignItems: 'center', borderRadius: 13, backgroundColor: colors.primary,
  },
  actionSecondary: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.rule },
  actionText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  actionTextSecondary: { fontSize: 15, fontWeight: '700', color: colors.primary, textAlign: 'center' },
  resultCard: { borderRadius: 20, borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.blush, padding: 17, gap: 10 },
  resultValue: { fontSize: 27, fontWeight: '600', color: colors.ink, fontVariant: ['tabular-nums'] },
  resultActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  formula: { color: colors.ink, fontSize: 15, lineHeight: 23 },
  error: { fontWeight: '600', color: colors.primary, fontSize: 15 },
  copyStatus: { color: colors.sage, fontSize: 13 },
  tabBar: {
    flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 6, gap: 5,
    backgroundColor: colors.background, borderTopWidth: 1, borderColor: colors.rule,
  },
  tab: { flex: 1, minWidth: 0, minHeight: 55, justifyContent: 'center', alignItems: 'center', borderRadius: 13, paddingHorizontal: 2, paddingVertical: 4 },
  tabSelected: { backgroundColor: colors.blush },
  tabLabel: { fontSize: 12, color: colors.muted, textAlign: 'center' },
  tabIcon: { fontSize: 22, color: colors.muted },
  tabSelectedText: { fontWeight: '700', color: colors.primary },
});

const themedStyles = artThemes.map((theme) => ({ ...theme, styles: createStyles(theme.colors) }));
const ThemeContext = createContext(themedStyles[0]);

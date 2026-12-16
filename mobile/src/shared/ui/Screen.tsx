import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { Lock } from "lucide-react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { scrollToReveal } from "./keyboardReveal";
import { Enter } from "./motion";
import { fontSize, MIN_TOUCH, radius, spacing, useDepth, useFocusGlow, usePalette } from "./theme";

/** Campo focado pede para a tela rolar até ele ficar acima do teclado. */
const RevealContext = createContext<() => void>(() => undefined);

/**
 * Rola a tela para o campo focado não ficar atrás do teclado. No Android de
 * ponta a ponta a janela não encolhe com o teclado, então a tela ganha um espaço
 * extra embaixo do tamanho do teclado e rola o que faltar.
 */
function useKeyboardReveal() {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  const keyboardTop = useRef<number | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const reveal = useCallback(() => {
    if (Platform.OS === "web") return;
    const top = keyboardTop.current;
    const field = TextInput.State.currentlyFocusedInput();
    if (top === null || !field) return;
    // Espera o espaço extra entrar no layout antes de medir.
    requestAnimationFrame(() =>
      field.measureInWindow((_x, y, _w, h) => {
        const delta = scrollToReveal(y, h, top);
        if (delta > 0) scrollRef.current?.scrollTo({ y: scrollY.current + delta, animated: true });
      }),
    );
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => {
      keyboardTop.current = e.endCoordinates.screenY;
      setKeyboardHeight(e.endCoordinates.height);
      reveal();
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      keyboardTop.current = null;
      setKeyboardHeight(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [reveal]);

  return { scrollRef, scrollY, keyboardHeight, reveal };
}

export function Screen({ title, children, edges = ["bottom", "left", "right"] }: { title: string; children: ReactNode; edges?: Edge[] }) {
  const palette = usePalette();
  const { scrollRef, scrollY, keyboardHeight, reveal } = useKeyboardReveal();
  return (
    <SafeAreaView edges={edges} style={[styles.safe, { backgroundColor: palette.background }]}>
      <RevealContext.Provider value={reveal}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.content, keyboardHeight > 0 && { paddingBottom: keyboardHeight + spacing.lg }]}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScroll={(e) => {
            scrollY.current = e.nativeEvent.contentOffset.y;
          }}
        >
          <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
            {title}
          </Text>
          {/* No celular quem anima a troca de tela é a navegação; na web ela não anima. */}
          {Platform.OS === "web" ? <Enter style={styles.enter}>{children}</Enter> : children}
        </ScrollView>
      </RevealContext.Provider>
    </SafeAreaView>
  );
}

export function Body({ children, muted }: { children: ReactNode; muted?: boolean }) {
  const palette = usePalette();
  return <Text style={[styles.body, { color: muted ? palette.muted : palette.text }]}>{children}</Text>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const palette = usePalette();
  return (
    <Text accessibilityRole="header" style={[styles.section, { color: palette.muted }]}>
      {children}
    </Text>
  );
}

export function ErrorText({ children, onDismiss }: { children: ReactNode; onDismiss?: () => void }) {
  const palette = usePalette();
  return children ? (
    <View style={styles.errorRow}>
      <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.body, styles.errorBody, { color: palette.danger }]}>
        {children}
      </Text>
      {onDismiss ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Dispensar aviso de falha" onPress={onDismiss} style={styles.dismissError}>
          <Text style={{ color: palette.danger, fontWeight: "700" }}>Dispensar</Text>
        </Pressable>
      ) : null}
    </View>
  ) : null;
}

/** Campo com rótulo visível, que também é o nome acessível (issue #72). */
/**
 * Campo de texto. Digitável: fundo claro, borda forte e contorno na cor da marca
 * ao tocar. Bloqueado (editable={false}): fundo cinza, borda tracejada, cadeado
 * e "não editável" no rótulo, para ninguém tentar digitar onde não pode.
 */
export function Field({ label, onFocus, onBlur, editable = true, ...props }: Omit<TextInputProps, "accessibilityLabel"> & { label: string }) {
  const palette = usePalette();
  const glow = useFocusGlow();
  const reveal = useContext(RevealContext);
  const [focused, setFocused] = useState(false);
  const locked = editable === false;
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const { multiline, value } = props;
  // No celular o campo cresce com o texto; no navegador, o textarea fica com duas linhas e corta o resto.
  useLayoutEffect(() => {
    if (Platform.OS !== "web" || !multiline || !input.current) return;
    const node = input.current as unknown as HTMLTextAreaElement;
    node.style.height = "auto";
    if (node.scrollHeight > 0) node.style.height = `${Math.min(node.scrollHeight + INPUT_BORDERS, MAX_MULTILINE_HEIGHT)}px`;
  }, [multiline, value]);
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: locked ? palette.lockedText : palette.text }]}>{label}</Text>
        {locked ? (
          <View style={styles.lockedTag}>
            <Lock size={13} color={palette.lockedText} />
            <Text style={[styles.lockedTagText, { color: palette.lockedText }]}>não editável</Text>
          </View>
        ) : null}
      </View>
      <TextInput
        accessibilityLabel={locked ? `${label}, não editável` : label}
        accessibilityState={{ disabled: locked }}
        placeholderTextColor={palette.placeholder}
        editable={editable}
        ref={input}
        style={[
          styles.input,
          multiline && styles.multiline,
          locked
            ? [styles.lockedInput, { color: palette.lockedText, borderColor: palette.border, backgroundColor: palette.lockedBackground }]
            : { color: palette.text, borderColor: focused ? palette.focusBorder : palette.inputBorder, borderWidth: focused ? 2 : 1.5, backgroundColor: palette.inputBackground, ...(focused ? glow : null) },
        ]}
        onFocus={(e) => {
          setFocused(true);
          reveal();
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...props}
      />
    </View>
  );
}

/** Cartão neutro para agrupar um item de lista. */
export function Card({ children, highlighted = false, raised = false, testID }: { children: ReactNode; highlighted?: boolean; raised?: boolean; testID?: string }) {
  const palette = usePalette();
  const depth = useDepth();
  return (
    <View
      testID={testID}
      style={[
        styles.card,
        { backgroundColor: highlighted ? palette.primarySurface : palette.surface, borderColor: highlighted ? palette.primaryBorder : palette.border },
        // Em relevo (menus e painéis): fundo elevado, sem borda dura e com sombra vinho.
        raised && !highlighted && [depth, styles.raised, { backgroundColor: palette.surface2, borderColor: palette.primarySurface }],
      ]}
    >
      {children}
    </View>
  );
}

/** Acima disso o campo de texto longo rola por dentro. */
const MAX_MULTILINE_HEIGHT = 320;
const INPUT_BORDERS = 4;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.lg * 2 },
  enter: { gap: spacing.md },
  title: { fontSize: fontSize.title, fontWeight: "800", letterSpacing: -0.3, marginBottom: spacing.xs },
  section: { fontSize: 13, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", marginTop: spacing.md },
  body: { fontSize: fontSize.body, lineHeight: 23 },
  errorRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  errorBody: { flex: 1 },
  dismissError: { minHeight: MIN_TOUCH, justifyContent: "center", paddingHorizontal: spacing.xs },
  field: { gap: spacing.xs },
  label: { flexShrink: 1, fontSize: 14, fontWeight: "700" },
  labelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.xs },
  lockedTag: { flexDirection: "row", alignItems: "center", gap: 4 },
  lockedTagText: { fontSize: 12, fontWeight: "700" },
  lockedInput: { borderStyle: "dashed", borderWidth: 1.5 },
  input: { minHeight: MIN_TOUCH, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, fontSize: fontSize.input },
  multiline: { paddingVertical: 12, lineHeight: 22, textAlignVertical: "top", maxHeight: MAX_MULTILINE_HEIGHT },
  card: { borderWidth: 1, borderRadius: radius.card, padding: spacing.md, gap: spacing.sm, overflow: "hidden" },
  // Sombra precisa de overflow visível para aparecer.
  raised: { overflow: "visible" },
});

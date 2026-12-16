import { firstPendingStep, fromDraftForm, REVIEW_STEP, stepProblem, STEPS, toDraftForm } from "../domain/registrationSteps";
import { emptyRegistration, registrationProblem, type RegistrationForm } from "../domain/registry";

const full: RegistrationForm = { ...emptyRegistration("Maceió", "AL"), name: "Padaria", shopType: "mercadinho", street: "Rua A", district: "Centro", staff: "2a5", womenOnStaff: "sim", adhesion: 4 };

describe("cadastro em etapas", () => {
  it("cada etapa só cobra o que está nela", () => {
    const empty = emptyRegistration("", "");
    expect(stepProblem(empty, 0)).toMatch(/nome/);
    expect(stepProblem({ ...empty, name: "Padaria", shopType: "mercadinho" }, 0)).toBeNull();
    expect(stepProblem({ ...full, cnpj: "123" }, 0)).toMatch(/CNPJ/);
    expect(stepProblem(empty, 1)).toMatch(/rua/);
    expect(stepProblem(empty, 2)).toBeNull();
    expect(stepProblem({ ...empty, phone: "99" }, 2)).toMatch(/DDD/);
    expect(stepProblem(empty, 4)).toMatch(/pessoas/);
    expect(stepProblem(empty, REVIEW_STEP)).toBeNull();
    expect(STEPS[REVIEW_STEP]).toBe("Revisão");
  });
  it("o envio volta para a primeira etapa com problema", () => {
    expect(firstPendingStep(full)).toBeNull();
    expect(registrationProblem(full)).toBeNull();
    expect(firstPendingStep({ ...full, email: "x" })).toBe(2);
    expect(registrationProblem({ ...full, email: "x" })).toMatch(/e-mail/);
  });
  it("o rascunho vai e volta igual, com escolhas em branco ou desconhecidas", () => {
    expect(fromDraftForm(toDraftForm(full))).toEqual(full);
    const half = { ...emptyRegistration("", ""), name: "Só o nome" };
    expect(toDraftForm(half)).toMatchObject({ shopType: "", staff: "", womenOnStaff: "", adhesion: null });
    expect(fromDraftForm(toDraftForm(half))).toEqual(half);
    expect(fromDraftForm({ shopType: "nave espacial" }).shopType).toBeNull();
  });
});

import { AccessGate } from "@/features/auth/components/AccessGate";
import { TrainingFlow } from "@/features/training/components/TrainingFlow";

export default function FormacaoScreen() {
  return (
    <AccessGate title="Formação" role="company">
      <TrainingFlow />
    </AccessGate>
  );
}

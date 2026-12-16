import { act } from "react";
import { Text } from "react-native";
import { createRoot } from "test-renderer";
import { MenuDisclosure } from "../components/MenuRow";

it("abrir um bloco fecha o outro", async () => {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<><MenuDisclosure icon="key" label="Senha" testID="a"><Text testID="bloco-a">a</Text></MenuDisclosure><MenuDisclosure icon="email" label="E-mail" testID="b"><Text testID="bloco-b">b</Text></MenuDisclosure></>));
  const byId = (id: string) => root.container.queryAll((n) => n.props.testID === id)[0];
  const press = (id: string) => act(async () => byId(id)!.props.onClick());
  await press("a");
  expect(byId("bloco-a")).toBeTruthy();
  await press("b");
  expect(byId("bloco-a")).toBeUndefined();
  expect(byId("bloco-b")).toBeTruthy();
  await press("b");
  expect(byId("bloco-b")).toBeUndefined();
});

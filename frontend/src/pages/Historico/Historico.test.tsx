// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { api } from "../../api/client";
import type { Evento, EventosListResponse } from "../../types/evento";
import Historico from "./index";

vi.mock("../../api/client", () => ({ api: { get: vi.fn() } }));
vi.mock("../../auth/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../auth/session")>()),
  getAuth: () => ({ token: "token-de-teste", userId: 1, email: "admin@conos.test", role: "admin" }),
}));
vi.mock("../../components/Header", () => ({ default: () => null }));
vi.mock("../../components/Menu", () => ({ default: () => null }));

type ApiGet = Mock<
  (url: string, config?: { params?: Record<string, string | number> }) => Promise<{ data: unknown }>
>;

const apiGet = api.get as unknown as ApiGet;

function evento(partial: Partial<Evento> & Pick<Evento, "id" | "detalhes">): Evento {
  return {
    acao: "medication.withdraw",
    entidade_tipo: "medication",
    entidade_id: partial.id,
    usuario_id: 3,
    usuario_email: "admin@exemplo.com",
    operador_nome: "Maria Silva",
    created_at: "2026-07-20 10:30:00",
    ...partial,
  };
}

const EVENTO_A = evento({
  id: 1,
  detalhes: { nome: "Metotrexato", quantidade: 2 },
});
const EVENTO_B = evento({
  id: 2,
  detalhes: { nome: "Dipirona", quantidade: 1 },
});
const EVENTO_VAZIO = evento({
  id: 3,
  acao: "usuario.register",
  entidade_tipo: "usuario",
  detalhes: {},
});
const EVENTO_PAGINA_2 = evento({
  id: 21,
  detalhes: { nome: "Loratadina", quantidade: 4 },
});

function pagina(items: Evento[], extras?: Partial<EventosListResponse>): EventosListResponse {
  return {
    items,
    total: extras?.total ?? items.length,
    page: extras?.page ?? 1,
    totalPages: extras?.totalPages ?? 1,
    limit: extras?.limit ?? 20,
  };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/historico"]}>
      <Historico />
    </MemoryRouter>,
  );
}

async function aguardarCarregamento() {
  await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
}

async function abrirSelectAcao() {
  const user = userEvent.setup();
  const label = document
    .getElementById("historico-acao-filter")
    ?.closest(".p-dropdown")
    ?.querySelector<HTMLElement>(".p-dropdown-label");
  if (!label) throw new Error("Filtro de ação não encontrado");
  await user.click(label);
  await waitFor(() => {
    expect(document.querySelectorAll(".p-dropdown-item").length).toBeGreaterThan(0);
  });
  return user;
}

describe("Historico", () => {
  beforeEach(() => {
    apiGet.mockImplementation(async (_url, config) => {
      const page = Number(config?.params?.page ?? 1);
      const q = String(config?.params?.q ?? "");
      const acao = config?.params?.acao;
      if (page === 2) {
        return { data: pagina([EVENTO_PAGINA_2], { page: 2, total: 21, totalPages: 2 }) };
      }
      if (q.includes("dipirona")) {
        return { data: pagina([EVENTO_B]) };
      }
      if (acao === "paciente.create") {
        return { data: pagina([]) };
      }
      return {
        data: pagina([EVENTO_A, EVENTO_B, EVENTO_VAZIO], { total: 21, totalPages: 2 }),
      };
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("mostra resumo na linha, lista só ao expandir e não expande linha sem detalhes", async () => {
    const user = userEvent.setup();
    renderPage();
    await aguardarCarregamento();

    expect(await screen.findByText("Nome: Metotrexato · Quantidade: 2")).toBeTruthy();
    expect(screen.getByText("Nome: Dipirona · Quantidade: 1")).toBeTruthy();
    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Ver detalhes" })).toHaveLength(2);

    await user.click(screen.getAllByRole("button", { name: "Ver detalhes" })[0]!);

    expect(screen.getByRole("button", { name: "Ocultar detalhes" }).getAttribute("aria-expanded")).toBe(
      "true",
    );
    expect(screen.getByText("Nome").closest(".historico-detalhe-item")?.textContent).toContain(
      "Metotrexato",
    );
    expect(screen.queryByText("Nome: Metotrexato · Quantidade: 2")).toBeNull();
    expect(screen.getByText("Nome: Dipirona · Quantidade: 1")).toBeTruthy();
  });

  it("mantém só uma linha expandida por vez", async () => {
    const user = userEvent.setup();
    renderPage();
    await aguardarCarregamento();
    await screen.findByText("Nome: Metotrexato · Quantidade: 2");

    const botoes = screen.getAllByRole("button", { name: "Ver detalhes" });
    await user.click(botoes[0]!);
    await user.click(screen.getByRole("button", { name: "Ver detalhes" }));

    expect(screen.getAllByRole("button", { name: "Ocultar detalhes" })).toHaveLength(1);
    expect(screen.getByText("Dipirona")).toBeTruthy();
    expect(screen.getByText("Nome: Metotrexato · Quantidade: 2")).toBeTruthy();
  });

  it("recolhe a expansão ao paginar, filtrar e buscar", async () => {
    const user = userEvent.setup();
    renderPage();
    await aguardarCarregamento();
    await screen.findByText("Nome: Metotrexato · Quantidade: 2");

    await user.click(screen.getAllByRole("button", { name: "Ver detalhes" })[0]!);
    expect(screen.getByRole("button", { name: "Ocultar detalhes" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Próxima" }));
    await aguardarCarregamento();
    await screen.findByText("Nome: Loratadina · Quantidade: 4");
    expect(screen.queryByRole("button", { name: "Ocultar detalhes" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Primeira" }));
    await aguardarCarregamento();
    await screen.findByText("Nome: Metotrexato · Quantidade: 2");

    await user.click(screen.getAllByRole("button", { name: "Ver detalhes" })[0]!);
    const filtroUser = await abrirSelectAcao();
    const opcao = [...document.querySelectorAll<HTMLElement>(".p-dropdown-item")].find((item) =>
      item.textContent?.includes("Cadastro de paciente"),
    );
    if (!opcao) throw new Error("Opção de ação não encontrada");
    await filtroUser.click(opcao);
    await aguardarCarregamento();
    expect(screen.queryByRole("button", { name: "Ocultar detalhes" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    await aguardarCarregamento();
    await screen.findByText("Nome: Metotrexato · Quantidade: 2");

    await user.click(screen.getAllByRole("button", { name: "Ver detalhes" })[0]!);
    await user.type(screen.getByPlaceholderText("Digite o responsável, detalhes ou ação"), "dipirona");
    await waitFor(() => {
      expect(apiGet.mock.calls.some(([, config]) => config?.params?.q === "dipirona")).toBe(true);
    });
    await aguardarCarregamento();
    expect(await screen.findByText("Nome: Dipirona · Quantidade: 1")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ocultar detalhes" })).toBeNull();
    expect(screen.queryByText("Nome: Metotrexato · Quantidade: 2")).toBeNull();
  });
});

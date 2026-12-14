// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatEventoDetalhes } from "../../utils/eventoLabels";
import EventoDetalhesCell from "./EventoDetalhesCell";

afterEach(() => {
  cleanup();
});

const detalhesCompletos = {
  medication_id: 36,
  nome: "IT_RETIRA",
  lote: "L1",
  quantidade: 1,
  paciente_id: 52,
  paciente_nome: "Maria",
  backfill: true,
  backfill_source: "movimentacoes",
  responsavel_desconhecido: true,
};

describe("EventoDetalhesCell", () => {
  it("mostra o resumo curto e omite a lista enquanto recolhida", () => {
    render(<EventoDetalhesCell detalhes={detalhesCompletos} onToggle={vi.fn()} />);

    expect(screen.getByText(formatEventoDetalhes(detalhesCompletos))).toBeTruthy();
    expect(formatEventoDetalhes(detalhesCompletos)).toBe(
      "Nome: IT_RETIRA · Lote: L1 · Quantidade: 1 · Paciente: Maria · Observação: Responsável não registrado na época",
    );
    expect(screen.queryByRole("definition")).toBeNull();
    expect(screen.queryByText("ID medicamento")).toBeNull();
    expect(screen.queryByText("backfill")).toBeNull();
    expect(screen.getByRole("button", { name: "Ver detalhes" }).getAttribute("aria-expanded")).toBe(
      "false",
    );
  });

  it("mostra a lista completa só quando expandida e preserva regras de rótulo", () => {
    render(
      <EventoDetalhesCell detalhes={detalhesCompletos} expanded onToggle={vi.fn()} />,
    );

    expect(screen.queryByText(formatEventoDetalhes(detalhesCompletos))).toBeNull();
    expect(screen.getByText("Nome").closest(".historico-detalhe-item")?.textContent).toContain(
      "IT_RETIRA",
    );
    expect(screen.getByText("Lote")).toBeTruthy();
    expect(screen.getByText("Quantidade")).toBeTruthy();
    expect(screen.getByText("Paciente")).toBeTruthy();
    expect(screen.getByText("Observação")).toBeTruthy();
    expect(screen.getByText("Responsável não registrado na época")).toBeTruthy();
    expect(screen.queryByText("ID medicamento")).toBeNull();
    expect(screen.queryByText("ID paciente")).toBeNull();
    expect(screen.queryByText("backfill")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Ocultar detalhes" }).getAttribute("aria-expanded"),
    ).toBe("true");
  });

  it("sem detalhes mostra traço e não oferece expansão", () => {
    const { rerender } = render(<EventoDetalhesCell detalhes={{}} onToggle={vi.fn()} />);

    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();

    rerender(<EventoDetalhesCell detalhes={undefined} onToggle={vi.fn()} />);
    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("expande e recolhe pelo botão, inclusive por teclado", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(<EventoDetalhesCell detalhes={{ nome: "Metotrexato", quantidade: 2 }} onToggle={onToggle} />);

    const botao = screen.getByRole("button", { name: "Ver detalhes" });
    await user.click(botao);
    expect(onToggle).toHaveBeenCalledTimes(1);

    botao.focus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onToggle).toHaveBeenCalledTimes(3);
  });
});

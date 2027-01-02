package project.gerenciamentoIndividual.main.service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import project.gerenciamentoIndividual.main.exception.BadRequestExceptionResult;
import project.gerenciamentoIndividual.main.model.Coluna;
import project.gerenciamentoIndividual.main.model.Item;
import project.gerenciamentoIndividual.main.model.Projeto;
import project.gerenciamentoIndividual.main.repositories.ColunaRepository;
import project.gerenciamentoIndividual.main.repositories.ItemRepository;

/** Board of a project: its columns and the items inside of them. */
@Service
public class ColunaService {
	
	private static final int NOME_MAX = 30;
	
	@Autowired
	private ColunaRepository colunaRepository;
	@Autowired
	private ItemRepository itemRepository;
	
	/** A project whose board was never saved gets the default columns, still without id. */
	public List<Coluna> getColunas(Long idtask) {
		List<Coluna> colunas = this.colunaRepository.findByProjeto(idtask);
		if (colunas.isEmpty()) {
			return padrao();
		}
		Map<Long, List<Item>> itens = new HashMap<>();
		for (Item item : this.itemRepository.findByProjeto(idtask)) {
			itens.computeIfAbsent(item.getColuna().getIdcoluna(), id -> new ArrayList<>()).add(item);
		}
		for (Coluna coluna : colunas) {
			coluna.setItens(itens.getOrDefault(coluna.getIdcoluna(), List.of()));
		}
		return colunas;
	}
	
	/** Makes the board equal to the list, whose order is the order of the columns and items. */
	@Transactional
	public List<Coluna> atualizar(Projeto projeto, List<Coluna> recebidas) {
		if (recebidas.isEmpty()) {
			throw new BadRequestExceptionResult("The project needs at least one column.");
		}
		Map<Long, Coluna> colunasAntigas = new HashMap<>();
		for (Coluna coluna : this.colunaRepository.findByProjeto(projeto.getIdtask())) {
			colunasAntigas.put(coluna.getIdcoluna(), coluna);
		}
		Map<Long, Item> itensAntigos = new HashMap<>();
		for (Item item : this.itemRepository.findByProjeto(projeto.getIdtask())) {
			itensAntigos.put(item.getIditem(), item);
		}
		List<Coluna> salvas = new ArrayList<>();
		for (Coluna recebida : recebidas) {
			validar(recebida);
			// An id that is not of this project is ignored: the column (or item) is created.
			Coluna coluna = colunasAntigas.remove(recebida.getIdcoluna());
			if (coluna == null) {
				coluna = new Coluna();
				coluna.setProjeto(projeto);
			}
			coluna.setNome(recebida.getNome().trim());
			coluna.setCor(recebida.getCor());
			coluna.setOrdem(salvas.size());
			coluna = this.colunaRepository.save(coluna);
			coluna.setItens(atualizarItens(coluna, recebida.getItens(), itensAntigos));
			salvas.add(coluna);
		}
		// Only now: an item may have moved from a removed column to another one.
		this.itemRepository.deleteAll(itensAntigos.values());
		this.itemRepository.flush();
		this.colunaRepository.deleteAll(colunasAntigas.values());
		return salvas;
	}
	
	private List<Item> atualizarItens(Coluna coluna, List<Item> recebidos, Map<Long, Item> antigos) {
		List<Item> salvos = new ArrayList<>();
		if (recebidos == null) {
			return salvos;
		}
		for (Item recebido : recebidos) {
			if (recebido.getTexto() == null || recebido.getTexto().isBlank()) {
				throw new BadRequestExceptionResult("The text of the item is required.");
			}
			Item item = antigos.remove(recebido.getIditem());
			if (item == null) {
				item = new Item();
			}
			item.setColuna(coluna);
			item.setTexto(recebido.getTexto().trim());
			item.setOrdem(salvos.size());
			salvos.add(this.itemRepository.save(item));
		}
		return salvos;
	}
	
	private void validar(Coluna coluna) {
		if (coluna.getNome() == null || coluna.getNome().isBlank() || coluna.getNome().trim().length() > NOME_MAX) {
			throw new BadRequestExceptionResult("The name of the column is required, with up to " + NOME_MAX + " characters.");
		}
		if (coluna.getCor() == null || !coluna.getCor().matches("#[0-9A-Fa-f]{6}")) {
			throw new BadRequestExceptionResult("Invalid color: " + coluna.getCor());
		}
	}
	
	private static List<Coluna> padrao() {
		// Escaped accents: the result does not depend on the encoding used to compile.
		List<Coluna> colunas = List.of(
				new Coluna("Planejamento", "#0067B8"),
				new Coluna("A Fazer", "#7A3EB8"),
				new Coluna("An\u00e1lise", "#0F7B5F"),
				new Coluna("Pend\u00eancias", "#A16207"),
				new Coluna("Impedimentos", "#B4540E"),
				new Coluna("Bugs", "#B42318"),
				new Coluna("Melhorias", "#0E7490"),
				new Coluna("Feito", "#15803D"));
		for (int ordem = 0; ordem < colunas.size(); ordem++) {
			colunas.get(ordem).setOrdem(ordem);
			colunas.get(ordem).setItens(List.of());
		}
		return colunas;
	}
}

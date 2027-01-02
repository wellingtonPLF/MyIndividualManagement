package project.gerenciamentoIndividual.main.model;

import java.util.List;

import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Transient;
import com.fasterxml.jackson.annotation.JsonBackReference;
import com.fasterxml.jackson.databind.annotation.JsonSerialize;

import project.gerenciamentoIndividual.main.serializer.ProjetoSerializer;

@Entity
@DiscriminatorValue("projeto")
@JsonSerialize(using = ProjetoSerializer.class)
public class Projeto extends Task{
	
	@Column(columnDefinition="TEXT")
	private String information;
	
	/**
	 * Board (columns with their items), filled by ProjetoService; null when they were not loaded or sent.
	 * Not mapped on purpose: saving a window, subarea or class also saves its projects,
	 * and must never change the board.
	 */
	@Transient
	private List<Coluna> colunas;
	
	@ManyToOne
	@JoinColumn(name="idclasse")
	@JsonBackReference(value="classe_Projeto")
	private Classe classe;
	
	public Projeto() {}

	public String getInformation() {
		return information;
	}

	public void setInformation(String information) {
		this.information = information;
	}

	public List<Coluna> getColunas() {
		return colunas;
	}

	public void setColunas(List<Coluna> colunas) {
		this.colunas = colunas;
	}
	
	public Classe getClasse() {
		return classe;
	}

	public void setClasse(Classe classe) {
		this.classe = classe;
	}
}

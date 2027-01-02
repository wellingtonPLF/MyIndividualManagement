package project.gerenciamentoIndividual.main.model;

import java.util.List;

import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;

/** One column of the board of a project. */
@Entity
@Table(name = "coluna")
public class Coluna {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long idcoluna;
	
	@Column(length=30, nullable=false)
	private String nome;
	
	/** #RRGGBB */
	@Column(length=7, nullable=false)
	private String cor;
	
	@Column(nullable=false)
	private Integer ordem;
	
	// The database deletes the columns together with the project.
	@ManyToOne(fetch=FetchType.LAZY, optional=false)
	@JoinColumn(name="idtask", nullable=false)
	@OnDelete(action=OnDeleteAction.CASCADE)
	@JsonIgnore
	private Projeto projeto;
	
	// Filled by ColunaService
	@Transient
	private List<Item> itens;
	
	public Coluna() {}
	
	public Coluna(String nome, String cor) {
		this.nome = nome;
		this.cor = cor;
	}

	public Long getIdcoluna() {
		return idcoluna;
	}

	public void setIdcoluna(Long idcoluna) {
		this.idcoluna = idcoluna;
	}

	public String getNome() {
		return nome;
	}

	public void setNome(String nome) {
		this.nome = nome;
	}

	public String getCor() {
		return cor;
	}

	public void setCor(String cor) {
		this.cor = cor;
	}

	public Integer getOrdem() {
		return ordem;
	}

	public void setOrdem(Integer ordem) {
		this.ordem = ordem;
	}

	public Projeto getProjeto() {
		return projeto;
	}

	public void setProjeto(Projeto projeto) {
		this.projeto = projeto;
	}

	public List<Item> getItens() {
		return itens;
	}

	public void setItens(List<Item> itens) {
		this.itens = itens;
	}
}

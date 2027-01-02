package project.gerenciamentoIndividual.main.model;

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

/** One card of the board of a project. */
@Entity
@Table(name = "item")
public class Item {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long iditem;
	
	@Column(columnDefinition="TEXT", nullable=false)
	private String texto;
	
	@Column(nullable=false)
	private Integer ordem;
	
	// The database deletes the items together with the column.
	@ManyToOne(fetch=FetchType.LAZY, optional=false)
	@JoinColumn(name="idcoluna", nullable=false)
	@OnDelete(action=OnDeleteAction.CASCADE)
	@JsonIgnore
	private Coluna coluna;
	
	public Item() {}

	public Long getIditem() {
		return iditem;
	}

	public void setIditem(Long iditem) {
		this.iditem = iditem;
	}

	public String getTexto() {
		return texto;
	}

	public void setTexto(String texto) {
		this.texto = texto;
	}

	public Integer getOrdem() {
		return ordem;
	}

	public void setOrdem(Integer ordem) {
		this.ordem = ordem;
	}

	public Coluna getColuna() {
		return coluna;
	}

	public void setColuna(Coluna coluna) {
		this.coluna = coluna;
	}
}

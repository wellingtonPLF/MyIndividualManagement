package project.gerenciamentoIndividual.main.service;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import project.gerenciamentoIndividual.main.model.Classe;
import project.gerenciamentoIndividual.main.model.Coluna;
import project.gerenciamentoIndividual.main.model.Projeto;
import project.gerenciamentoIndividual.main.model.Task;
import project.gerenciamentoIndividual.main.repositories.ProjetoRepository;
import project.gerenciamentoIndividual.main.repositories.TaskRepository;

@Service
public class ProjetoService {
	
	@Autowired
	private ProjetoRepository projetoRepository;
	@Autowired
	private ColunaService colunaService;

	public List<Projeto> getProjetos() {
		return this.projetoRepository.findAll();
	}
	   
	public Projeto getProjetoPorId(Long id) {
		Projeto projeto = this.projetoRepository.findById(id).orElse(null);
		if (projeto != null) {
			projeto.setColunas(this.colunaService.getColunas(id));
		}
		return projeto;
	}
		
	public List<Task> getRequestProjectTask(Long iduser){
		return this.projetoRepository.requestProjectTask(iduser);
	}
   
	public List<Task> getRequestLate(Long iduser){
		return this.projetoRepository.requestLate(iduser);
	}
	
	public List<Task> getRequestUndefined(Long iduser){
		return this.projetoRepository.requestUndefined(iduser);
	}
	
	public Classe getClasseByIdTask(Long id) {
		return this.projetoRepository.getClasseByIdTask(id);
	}
	    
	@Transactional
	public Projeto inserirOuAtualizar(Projeto projeto) {
		List<Coluna> colunas = projeto.getColunas();
		Projeto salvo = this.projetoRepository.save(projeto);
		// Without the list (e.g. only the name was changed) the board stays as it is.
		salvo.setColunas(colunas == null ? null : this.colunaService.atualizar(salvo, colunas));
		return salvo;
	}
	   
	public void apagar(Long idprojeto) {
		this.projetoRepository.deleteById(idprojeto);
	}   
}

import { Link } from 'react-router-dom'

export function LessonBreadcrumbs({ course, slug, level, title }:{course:string;slug:string;level:number;title?:string}) {
  return <nav aria-label="Breadcrumbs"><ol className="lesson-breadcrumbs"><li><Link to="/">Home</Link></li><li><Link to="/interview/">Interview</Link></li><li><Link to={`/interview/${slug}/`}>{course}</Link></li><li><Link to={`/interview/${slug}/levels/${level}/`}>Level {level}</Link></li>{title&&<li aria-current="page">{title}</li>}</ol></nav>
}

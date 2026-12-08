import { useMemo } from 'react'
import { useSeo } from '../seo/useSeo'
import { SITE_URL } from '../locations/registry'
import { LOGO_URL } from '../seo/site'
import { getRobotsDirective, type ContentStatus } from '../seo/robots'

export function useAcademySeo(title:string, description:string, path:string, status:ContentStatus='COMPLETE', privatePage=false){
  privatePage = privatePage || /^\/(learn|lms)(\/|$)/.test(path)
  const seo=useMemo(()=>({title,description,canonical:privatePage ? '' : `${SITE_URL}${path}`,
    robots:privatePage ? 'noindex, nofollow' : getRobotsDirective({kind:'content',status}),
    og:{title,description,url:`${SITE_URL}${privatePage ? '/lms/' : path}`,image:LOGO_URL,type:'website'},
    json_ld:privatePage ? null : {'@context':'https://schema.org','@type':'CollectionPage',name:title,description,url:`${SITE_URL}${path}`},
  }),[title,description,path,status,privatePage])
  useSeo(seo)
}
